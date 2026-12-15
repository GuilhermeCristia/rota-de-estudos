import { describe, expect, it } from "vitest";
import { TEXTO_REDES } from "@/test/fixtures";
import {
  alternarAlvo,
  alvosDaUrl,
  descricaoDaIa,
  juntarNomes,
  mensagemDoResultado,
  montarMaterial,
  nomeDoMaterial,
  nomesDosAlvos,
  questoesValidas,
  textoSuficiente,
  type Alvos,
  type RespostasIa,
} from "./geracao";

const TODOS: Alvos = { mapa: true, questoes: true, resumo: true };
const naoPedido = { status: "rejected", reason: null } as const;
const SEM_IA: RespostasIa = { mapa: naoPedido, questoes: naoPedido, resumo: naoPedido };
const ok = (value: unknown) => ({ status: "fulfilled" as const, value });
const questao = (enunciado: string) => ({
  enunciado,
  alternativas: ["a", "b", "c", "d"],
  correta: 1,
  explicacao: "",
});
const base = {
  texto: TEXTO_REDES,
  nome: "Redes",
  qtd: 5,
  tamanho: "curto" as const,
  alvos: TODOS,
};

describe("alvos", () => {
  it("juntarNomes escreve como em português", () => {
    expect(juntarNomes(["a"])).toBe("a");
    expect(juntarNomes(["a", "b", "c"])).toBe("a, b e c");
    expect(juntarNomes([])).toBeUndefined();
  });

  it("alvosDaUrl só reconhece questoes e resumo", () => {
    expect(alvosDaUrl("questoes")).toEqual({ mapa: false, questoes: true, resumo: false });
    expect(alvosDaUrl("resumo")).toEqual({ mapa: false, questoes: false, resumo: true });
    expect(alvosDaUrl("mapa")).toBeNull();
    expect(alvosDaUrl(null)).toBeNull();
  });

  it("alternarAlvo nunca deixa tudo desmarcado", () => {
    const so = { mapa: true, questoes: false, resumo: false };
    expect(alternarAlvo(so, "mapa")).toBe(so);
    expect(alternarAlvo(so, "resumo")).toEqual({ mapa: true, questoes: false, resumo: true });
  });

  it("nomesDosAlvos e descricaoDaIa", () => {
    expect(nomesDosAlvos(TODOS)).toBe("mapa mental, questionário e resumo");
    expect(descricaoDaIa({ mapa: false, questoes: true, resumo: false }, "concurseiro")).toBe(
      "Questões no estilo das bancas",
    );
    expect(descricaoDaIa({ mapa: true, questoes: true, resumo: false }, "universitario")).toBe(
      "Mapa com explicações e conexões, questões mais elaboradas",
    );
  });
});

describe("entrada", () => {
  it("textoSuficiente ignora espaços e pede 200 caracteres", () => {
    expect(textoSuficiente("a ".repeat(199))).toBe(false);
    expect(textoSuficiente("a".repeat(200))).toBe(true);
  });

  it("nomeDoMaterial usa o título, o nome do PDF ou um padrão", () => {
    expect(nomeDoMaterial(" Atos ", "x.pdf")).toBe("Atos");
    expect(nomeDoMaterial("", "Apostila.PDF")).toBe("Apostila");
    expect(nomeDoMaterial("")).toBe("Material de estudo");
  });

  it("questoesValidas descarta questões quebradas", () => {
    const boas = questoesValidas([
      questao("ok"),
      { ...questao("correta fora"), correta: 4 },
      { ...questao("uma alternativa"), alternativas: ["a"] },
      { ...questao(""), correta: 0 },
    ]);
    expect(boas.map((q) => q.enunciado)).toEqual(["ok"]);
    expect(questoesValidas(undefined)).toEqual([]);
  });
});

describe("montarMaterial", () => {
  it("sem IA, gera tudo localmente e sem aviso", () => {
    const m = montarMaterial({ ...base, usouIa: false, respostas: SEM_IA });
    expect(m.origemMapa).toBe("local");
    expect(m.mapa?.raiz.texto).toBeTruthy();
    expect(m.questoes.length).toBeGreaterThan(0);
    expect(m.questoes.length).toBeLessThanOrEqual(5);
    expect(m.resumo?.origem).toBe("local");
    expect(m.comIa).toBe(false);
    expect(m.avisoIa).toBe("");
  });

  it("só gera o que foi pedido", () => {
    const m = montarMaterial({
      ...base,
      alvos: { mapa: false, questoes: false, resumo: true },
      usouIa: false,
      respostas: SEM_IA,
    });
    expect(m.mapa).toBeNull();
    expect(m.questoes).toEqual([]);
    expect(m.resumo).not.toBeNull();
  });

  it("usa a IA no que ela entregou e completa as questões com o gerador local", () => {
    const m = montarMaterial({
      ...base,
      usouIa: true,
      respostas: {
        mapa: ok({ mapa: { texto: "Redes (IA)", filhos: [] }, resumo: "r", conexoes: [] }),
        questoes: ok({ questoes: [questao("da IA"), { enunciado: "quebrada" }] }),
        resumo: { status: "rejected", reason: 503 },
      },
    });
    expect(m.origemMapa).toBe("ia");
    expect(m.mapa?.raiz.texto).toBe("Redes (IA)");
    expect(m.origemQuestoes).toBe("ia");
    expect(m.questoes[0].enunciado).toBe("da IA");
    expect(m.questoes.length).toBeGreaterThan(1);
    expect(m.resumo?.origem).toBe("local");
    expect(m.comIa).toBe(true);
    expect(m.avisoIa).toMatch(/A IA não respondeu a tudo/);
  });

  it("avisa quando a cota da IA acabou (429)", () => {
    const m = montarMaterial({
      ...base,
      usouIa: true,
      respostas: { ...SEM_IA, mapa: { status: "rejected", reason: 429 } },
    });
    expect(m.avisoIa).toMatch(/cota gratuita/);
  });
});

describe("mensagemDoResultado", () => {
  it("lista o que foi feito e avisa quando rendeu menos questões", () => {
    expect(
      mensagemDoResultado({
        feitos: ["mapa mental", "questionário com 3 questões"],
        comIa: true,
        avisoIa: "",
        pediuQuestoes: true,
        questoes: 3,
        qtd: 10,
      }),
    ).toBe(
      "Pronto: mapa mental e questionário com 3 questões (com IA). O material rendeu 3 das 10 questões pedidas; materiais mais longos ou com definições e listas geram mais.",
    );
  });

  it("sem nada feito, explica que não deu para gerar questões", () => {
    expect(
      mensagemDoResultado({
        feitos: [],
        comIa: false,
        avisoIa: "",
        pediuQuestoes: false,
        questoes: 0,
        qtd: 10,
      }),
    ).toBe("Não foi possível gerar questões com este material.");
  });
});
