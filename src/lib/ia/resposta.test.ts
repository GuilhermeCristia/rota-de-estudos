import { describe, expect, it } from "vitest";
import { ErroPedidoIa, ehCotaEsgotada, normalizarCartoes, normalizarQuestoes } from "./resposta";

const questao = {
  enunciado: "O que a fotossíntese produz?",
  alternativas: ["Glicose", "Petróleo", "Sal", "Ferro"],
  correta: 0,
  explicacao: "A planta transforma luz em glicose.",
  tipo: "definicao",
  nivel: "facil",
};

describe("normalizarQuestoes", () => {
  it("mantém as questões bem formadas", () => {
    expect(normalizarQuestoes([questao])).toEqual([questao]);
  });

  it("aceita qualquer entrada sem lançar erro", () => {
    expect(normalizarQuestoes(undefined)).toEqual([]);
    expect(normalizarQuestoes("questões")).toEqual([]);
    expect(normalizarQuestoes({ questoes: [questao] })).toEqual([]);
    expect(normalizarQuestoes([null, 3, "texto", [], questao])).toEqual([questao]);
  });

  it("descarta questões sem enunciado ou com alternativas que não são texto", () => {
    expect(
      normalizarQuestoes([
        { ...questao, enunciado: "   " },
        { ...questao, enunciado: 42 },
        { ...questao, alternativas: "A, B, C" },
        { ...questao, alternativas: ["Glicose", 2, "Sal"] },
        { ...questao, alternativas: ["Glicose", "", "Sal"] },
        { ...questao, alternativas: ["Glicose"] },
        { ...questao, alternativas: ["a", "b", "c", "d", "e", "f", "g"] },
      ]),
    ).toEqual([]);
  });

  it("descarta questões com a correta fora do intervalo ou que não é um índice", () => {
    expect(
      normalizarQuestoes([
        { ...questao, correta: 4 },
        { ...questao, correta: -1 },
        { ...questao, correta: 1.5 },
        { ...questao, correta: "0" },
        { ...questao, correta: undefined },
      ]),
    ).toEqual([]);
  });

  it("limpa os textos e ignora tipo e nível desconhecidos", () => {
    const [q] = normalizarQuestoes([
      {
        enunciado: `  ${"x".repeat(2000)}  `,
        alternativas: [" Certo ", "Errado"],
        correta: 1,
        explicacao: 7,
        tipo: "inventado",
        nivel: "impossivel",
      },
    ]);
    expect(q.enunciado).toHaveLength(1500);
    expect(q.alternativas).toEqual(["Certo", "Errado"]);
    expect(q).not.toHaveProperty("explicacao");
    expect(q).not.toHaveProperty("tipo");
    expect(q).not.toHaveProperty("nivel");
  });

  it("devolve no máximo 20 questões", () => {
    expect(normalizarQuestoes(Array(30).fill(questao))).toHaveLength(20);
  });
});

describe("normalizarCartoes", () => {
  it("só aceita frentes que são perguntas ou lacunas", () => {
    const cartoes = normalizarCartoes([
      { frente: "O que é uma célula?", verso: "A menor unidade da vida." },
      { frente: "Complete: a ____ produz energia", verso: "mitocôndria", contexto: " Biologia " },
      { frente: "Classificação", verso: "solto" },
      { frente: "Termina em ?sss", verso: "não é pergunta" },
      { frente: "Sem verso?", verso: "" },
      null,
    ]);
    expect(cartoes).toEqual([
      { frente: "O que é uma célula?", verso: "A menor unidade da vida.", contexto: undefined },
      { frente: "Complete: a ____ produz energia", verso: "mitocôndria", contexto: "Biologia" },
    ]);
    expect(normalizarCartoes("nada")).toEqual([]);
  });
});

describe("ehCotaEsgotada", () => {
  it("reconhece só o erro 429 da IA", () => {
    expect(ehCotaEsgotada(new ErroPedidoIa(429))).toBe(true);
    expect(ehCotaEsgotada(new ErroPedidoIa(503))).toBe(false);
    expect(ehCotaEsgotada(429)).toBe(false);
    expect(ehCotaEsgotada(null)).toBe(false);
  });
});
