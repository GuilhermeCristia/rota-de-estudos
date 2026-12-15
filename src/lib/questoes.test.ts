import { describe, expect, it } from "vitest";
import { TEXTO_LICITACOES, TEXTO_REDES } from "@/test/fixtures";
import { extrairDefinicoes, semAcento } from "./material";
import { gerarQuestoesLocal } from "./questoes";
import type { Modo, Questao, TipoQuestao } from "./tipos";

const TIPOS: TipoQuestao[] = [
  "definicao",
  "conceito",
  "certo-errado",
  "afirmativas",
  "exceto",
  "numerica",
  "lacuna",
];

const QUANTIDADE = 12;
const textos = { redes: TEXTO_REDES, licitações: TEXTO_LICITACOES };
const modos: Modo[] = ["universitario", "concurseiro"];
const casos = Object.entries(textos).flatMap(([nome, texto]) =>
  modos.map((modo) => ({
    nome,
    texto,
    modo,
    questoes: gerarQuestoesLocal(texto, QUANTIDADE, modo),
  })),
);

/** Compara ignorando acentos, maiúsculas e espaços. */
const plano = (s: string) => semAcento(s).replace(/\s+/g, " ");

/** Trecho entre aspas do enunciado (lacuna e numérica). */
const trechoCitado = (q: Questao) => q.enunciado.match(/"([^"]+)"/)?.[1] ?? "";

describe("gerarQuestoesLocal", () => {
  it("devolve lista vazia quando o material é curto demais", () => {
    expect(gerarQuestoesLocal("Texto curto.", 10)).toEqual([]);
  });

  it("é determinística: o mesmo material gera as mesmas questões", () => {
    expect(gerarQuestoesLocal(TEXTO_REDES, 10)).toEqual(gerarQuestoesLocal(TEXTO_REDES, 10));
  });

  it.each(casos)("gera a quantidade pedida ($nome, $modo)", ({ questoes }) => {
    expect(questoes).toHaveLength(QUANTIDADE);
  });

  it("nunca passa da quantidade pedida, mesmo com material insuficiente", () => {
    const muitas = gerarQuestoesLocal(TEXTO_REDES, 200);
    expect(muitas.length).toBeGreaterThan(0);
    expect(muitas.length).toBeLessThan(200);
    expect(gerarQuestoesLocal(TEXTO_REDES, 3)).toHaveLength(3);
  });

  it("cobre os 7 tipos de questão entre os materiais e perfis", () => {
    const tipos = new Set(casos.flatMap((c) => c.questoes.map((q) => q.tipo)));
    expect([...tipos].sort()).toEqual([...TIPOS].sort());
  });

  it("mistura vários tipos em cada questionário", () => {
    for (const { questoes } of casos)
      expect(new Set(questoes.map((q) => q.tipo)).size).toBeGreaterThanOrEqual(4);
  });

  it("concurseiro recebe mais certo/errado que universitário", () => {
    const contar = (modo: Modo) =>
      casos
        .filter((c) => c.modo === modo)
        .flatMap((c) => c.questoes)
        .filter((q) => q.tipo === "certo-errado").length;
    expect(contar("concurseiro")).toBeGreaterThan(contar("universitario"));
  });

  describe.each(casos)("estrutura de cada questão ($nome, $modo)", ({ questoes }) => {
    it("tem a alternativa correta dentro da lista", () => {
      for (const q of questoes) {
        expect(Number.isInteger(q.correta)).toBe(true);
        expect(q.correta).toBeGreaterThanOrEqual(0);
        expect(q.correta).toBeLessThan(q.alternativas.length);
        expect(q.alternativas[q.correta].trim()).not.toBe("");
      }
    });

    it("usa 2 alternativas em certo/errado e 4 nos demais tipos", () => {
      for (const q of questoes) {
        if (q.tipo === "certo-errado") expect(q.alternativas).toEqual(["Certo", "Errado"]);
        else expect(q.alternativas).toHaveLength(4);
      }
    });

    it("não repete alternativas nem enunciados", () => {
      for (const q of questoes) {
        expect(new Set(q.alternativas.map(plano)).size).toBe(q.alternativas.length);
      }
      expect(new Set(questoes.map((q) => q.enunciado)).size).toBe(questoes.length);
    });

    it("traz uma explicação tirada do material", () => {
      for (const q of questoes) expect(q.explicacao?.length).toBeGreaterThan(10);
    });
  });

  describe.each(casos)(
    "a resposta correta vem do material ($nome, $modo)",
    ({ texto, questoes }) => {
      const fonte = plano(texto);

      it("definição: a alternativa correta é a definição do texto", () => {
        for (const q of questoes.filter((x) => x.tipo === "definicao")) {
          const certa = plano(q.alternativas[q.correta]);
          expect(fonte).toContain(certa);
        }
      });

      it("lacuna e numérica: preencher com a correta reconstrói a frase original", () => {
        for (const q of questoes.filter((x) => x.tipo === "lacuna" || x.tipo === "numerica")) {
          const frase = trechoCitado(q).replace("_____", q.alternativas[q.correta]);
          expect(fonte).toContain(plano(frase));
          for (const [i, alt] of q.alternativas.entries()) {
            if (i !== q.correta)
              expect(fonte).not.toContain(plano(trechoCitado(q).replace("_____", alt)));
          }
        }
      });

      it("certo/errado: o item é Certo só quando está no texto", () => {
        for (const q of questoes.filter((x) => x.tipo === "certo-errado")) {
          const item = q.enunciado.split(/\n\s*\n/).pop()!;
          const noTexto = fonte.includes(plano(item));
          expect(q.alternativas[q.correta]).toBe(noTexto ? "Certo" : "Errado");
        }
      });
    },
  );

  /** Quantas vezes a correta cai em A, B, C e D nas questões de 4 alternativas. */
  const posicoes = (questoes: Questao[]) => {
    const quatro = questoes.filter((q) => q.alternativas.length === 4 && q.tipo !== "afirmativas");
    return [0, 1, 2, 3].map((p) => quatro.filter((q) => q.correta === p).length);
  };

  it("não deixa a correta sempre na mesma letra", () => {
    for (const { questoes } of casos)
      expect(posicoes(questoes).filter((n) => n > 0).length).toBeGreaterThanOrEqual(3);
  });

  it("equilibra a posição da correta entre A, B, C e D (diferença máxima de 1)", () => {
    for (const { questoes } of casos) {
      const contagem = posicoes(questoes);
      expect(Math.max(...contagem) - Math.min(...contagem)).toBeLessThanOrEqual(1);
    }
  });

  it("certo/errado alterna itens verdadeiros e falsos", () => {
    const juizos = casos.flatMap((c) => c.questoes).filter((q) => q.tipo === "certo-errado");
    const certos = juizos.filter((q) => q.correta === 0).length;
    expect(Math.abs(certos - (juizos.length - certos))).toBeLessThanOrEqual(casos.length);
  });
});

describe("extrairDefinicoes", () => {
  const frases = (...textos: string[]) => textos.map((texto, i) => ({ texto, i, pontos: 1 }));

  it("não trata rótulos de aviso antes dos dois-pontos como termos", () => {
    const defs = extrairDefinicoes(
      frases(
        "Atenção: o firewall não impede ataques que chegam por conexões já autorizadas.",
        "Importante: a homologação encerra o procedimento licitatório da administração.",
        "Dica: revise os conceitos de rede antes de começar os exercícios de fixação.",
        "Nota: o prazo de recurso começa a contar a partir da publicação do resultado.",
      ),
    );
    expect(defs).toEqual([]);
  });

  it("mantém definições com dois-pontos de termos de verdade", () => {
    const defs = extrairDefinicoes(
      frases("Nota fiscal: documento que registra a venda de mercadorias ou serviços."),
    );
    expect(defs.map((d) => d.termo)).toEqual(["Nota fiscal"]);
  });
});
