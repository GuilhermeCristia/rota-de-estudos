import { describe, expect, it } from "vitest";
import { rotuloCombinacao } from "./candidatas-frases";
import { alternativasDistintas, questao, regexPalavra } from "./comum";
import { termosParecidos } from "./distratores";
import { moverCorreta } from "./gerar";

describe("termosParecidos", () => {
  it("prefere a mesma terminação e não repete a raiz do termo", () => {
    const r = termosParecidos(
      "Licitação",
      ["Licitações", "Contratação", "Servidor", "Homologação"],
      2,
      1,
    );
    expect(r).toHaveLength(2);
    expect(r).not.toContain("Licitações");
    expect(r).toEqual(expect.arrayContaining(["Contratação", "Homologação"]));
  });
});

describe("utilitários", () => {
  it("regexPalavra respeita limites com acento", () => {
    expect(regexPalavra("ato").test("o ato administrativo")).toBe(true);
    expect(regexPalavra("ato").test("o contrato")).toBe(false);
    expect(regexPalavra("ção").test("licitação")).toBe(false);
  });

  it("alternativasDistintas recusa repetidas (sem acento) e vazias", () => {
    expect(alternativasDistintas(["Ação", "Acao"])).toBe(false);
    expect(alternativasDistintas(["A", " "])).toBe(false);
    expect(alternativasDistintas(["A", "B"])).toBe(true);
  });

  it("rotuloCombinacao escreve como as bancas", () => {
    expect(rotuloCombinacao([true, false, false])).toBe("Apenas I");
    expect(rotuloCombinacao([false, true, true])).toBe("Apenas II e III");
    expect(rotuloCombinacao([true, true, true])).toBe("I, II e III");
  });

  it("moverCorreta põe a correta na posição pedida e mantém a ordem das outras", () => {
    const q = questao("conceito", "?", ["certa", "b", "c", "d"], 0, "");
    const m = moverCorreta(q, 2);
    expect(m.alternativas).toEqual(["b", "c", "certa", "d"]);
    expect(m.correta).toBe(2);
    expect(m.nivel).toBe("facil");
  });
});
