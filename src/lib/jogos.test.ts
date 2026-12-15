import { describe, expect, it } from "vitest";
import { MAPA, QUESTIONARIO, RESUMO, MAPAS, QUESTIONARIOS, RESUMOS } from "@/test/materiais";
import {
  afirmacoesDisponiveis,
  montagemDoMapa,
  paresDisponiveis,
  perguntasDisponiveis,
} from "./jogos";
import type { MapaMental } from "./tipos";

describe("paresDisponiveis", () => {
  const pares = paresDisponiveis([MAPA], [QUESTIONARIO], [RESUMO]);
  const termos = pares.map((p) => p.termo);

  it("tira pares das definições, dos nós com detalhe, das questões de conceito e dos resumos", () => {
    expect(termos).toEqual(
      expect.arrayContaining([
        "Protocolo",
        "Roteador",
        "Latência",
        "Firewall",
        "TCP",
        "UDP",
        "DNS",
      ]),
    );
    expect(pares.find((p) => p.termo === "Protocolo")!.definicao).toBe(
      "Conjunto de regras que define a comunicação entre dispositivos",
    );
  });

  it("não usa ramos de nível 1 (categorias) como conceito", () => {
    expect(termos).not.toContain("Conceitos fundamentais");
  });

  it("esconde o termo dentro da própria definição", () => {
    const roteador = pares.find((p) => p.termo === "Roteador")!;
    expect(roteador.definicao).not.toMatch(/roteador/i);
    expect(roteador.definicao).toContain("…");
  });

  it("não repete termos (sem diferenciar maiúsculas)", () => {
    const repetido = paresDisponiveis([MAPA, MAPA], [], [RESUMO, RESUMO]);
    const chaves = repetido.map((p) => p.termo.toLowerCase());
    expect(new Set(chaves).size).toBe(chaves.length);
  });
});

describe("afirmacoesDisponiveis", () => {
  const afirmacoes = afirmacoesDisponiveis(MAPAS, QUESTIONARIOS, 3, RESUMOS);

  it("é determinística para a mesma semente", () => {
    expect(afirmacoesDisponiveis(MAPAS, QUESTIONARIOS, 3, RESUMOS)).toEqual(afirmacoes);
  });

  it("aproveita as questões certo/errado com o gabarito certo", () => {
    const [a] = afirmacoesDisponiveis([], [QUESTIONARIO], 1);
    expect(a).toEqual({
      texto: "O protocolo UDP garante a entrega dos pacotes.",
      verdadeira: false,
      explicacao: "O UDP não garante a entrega.",
    });
  });

  it("mistura afirmações verdadeiras e falsas em proporção parecida", () => {
    const verdadeiras = afirmacoes.filter((a) => a.verdadeira).length;
    expect(afirmacoes.length).toBeGreaterThan(10);
    expect(verdadeiras / afirmacoes.length).toBeGreaterThan(0.3);
    expect(verdadeiras / afirmacoes.length).toBeLessThan(0.7);
  });

  it("toda afirmação falsa explica o erro", () => {
    for (const a of afirmacoes.filter((x) => !x.verdadeira))
      expect(a.explicacao).toMatch(/^Errado/);
  });

  it("nos conceitos do resumo, a falsa troca a definição pela de outro conceito", () => {
    const so = afirmacoesDisponiveis([], [], 1, [{ ...RESUMO, secoes: [] }]);
    for (const a of so) {
      const [termo] = a.texto.split(":");
      const original = RESUMO.conceitos.find((c) => c.termo === termo)!;
      const correta = a.texto.toLowerCase().includes(original.definicao.toLowerCase());
      expect(correta).toBe(a.verdadeira);
    }
  });
});

describe("perguntasDisponiveis", () => {
  const perguntas = perguntasDisponiveis(MAPAS, QUESTIONARIOS, 5, RESUMOS);

  it("mantém a alternativa correta apontando para a resposta original", () => {
    const dasQuestoes = perguntasDisponiveis([], [QUESTIONARIO], 9);
    for (const p of dasQuestoes) {
      const original = QUESTIONARIO.questoes.find((q) => q.enunciado === p.enunciado)!;
      expect(p.alternativas[p.correta]).toBe(original.alternativas[original.correta]);
      expect([...p.alternativas].sort()).toEqual([...original.alternativas].sort());
    }
  });

  it("deixa de fora as afirmativas I-II-III, longas demais para a batalha", () => {
    expect(
      perguntasDisponiveis([], [QUESTIONARIO], 9).some((p) => p.enunciado.includes("II. B")),
    ).toBe(false);
  });

  it("toda pergunta tem resposta válida e alternativas sem repetição", () => {
    expect(perguntas.length).toBeGreaterThanOrEqual(20);
    for (const p of perguntas) {
      expect(p.correta).toBeGreaterThanOrEqual(0);
      expect(p.correta).toBeLessThan(p.alternativas.length);
      expect(new Set(p.alternativas).size).toBe(p.alternativas.length);
    }
  });

  it("é determinística para a mesma semente", () => {
    expect(perguntasDisponiveis(MAPAS, QUESTIONARIOS, 5, RESUMOS)).toEqual(perguntas);
  });
});

describe("montagemDoMapa", () => {
  it("precisa de pelo menos 2 ramos com 2 filhos", () => {
    const pobre: MapaMental = {
      ...MAPA,
      raiz: { texto: "R", filhos: [{ texto: "A", filhos: [{ texto: "a1" }, { texto: "a2" }] }] },
    };
    expect(montagemDoMapa(pobre, 1)).toBeNull();
  });

  it("cada item pertence ao ramo indicado e respeita os limites", () => {
    const m = montagemDoMapa(MAPA, 4, 3, 2)!;
    expect(m.titulo).toBe("Redes");
    expect(m.ramos.length).toBe(3);
    for (const item of m.itens) {
      const ramo = MAPA.raiz.filhos!.find((r) => r.texto === m.ramos[item.ramo])!;
      expect(ramo.filhos!.map((f) => f.texto)).toContain(item.texto);
    }
    for (let i = 0; i < m.ramos.length; i++)
      expect(m.itens.filter((x) => x.ramo === i).length).toBeLessThanOrEqual(2);
  });
});
