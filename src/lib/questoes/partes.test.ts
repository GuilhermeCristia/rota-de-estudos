import { describe, expect, it } from "vitest";
import { rotuloCombinacao } from "./candidatas-frases";
import { alternativasDistintas, questao, regexPalavra } from "./comum";
import { termosParecidos } from "./distratores";
import { falsificar, numerosProximos } from "./falsificar";
import { moverCorreta } from "./gerar";
import { substantivos } from "./mineracao";

describe("falsificar", () => {
  it("troca a palavra por antônimo mantendo a maiúscula", () => {
    const r = falsificar("Sempre há revisão do ato.", 1);
    expect(r?.texto).toBe("Nunca há revisão do ato.");
    expect(r?.mudanca).toContain('"Sempre" foi trocado por "Nunca"');
  });

  it("retira uma negação", () => {
    expect(falsificar("O recurso não possui efeito suspensivo.", 1)?.texto).toBe(
      "O recurso possui efeito suspensivo.",
    );
  });

  it("muda um número com unidade", () => {
    const r = falsificar("O prazo de recurso tem 5 dias úteis.", 1);
    expect(r?.texto).not.toContain(" 5 dias");
    expect(r?.mudanca).toMatch(/o valor 5 foi trocado por \d+/);
  });

  it("acrescenta negação quando não há outra alteração", () => {
    expect(falsificar("O servidor pode recusar a conexão.", 1)?.texto).toBe(
      "O servidor não pode recusar a conexão.",
    );
  });

  it("devolve null quando a frase não tem o que alterar", () => {
    expect(falsificar("Uma frase qualquer sobre redes.", 1)).toBeNull();
  });
});

describe("numerosProximos", () => {
  it("dá até 3 valores positivos, diferentes do original", () => {
    const v = numerosProximos(10, "dias", 7);
    expect(v).toHaveLength(3);
    expect(v).not.toContain(10);
    expect(v.every((x) => x > 0)).toBe(true);
  });

  it("não passa de 100 em porcentagens", () => {
    expect(numerosProximos(80, "%", 3).every((x) => x <= 100)).toBe(true);
  });
});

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

  it("substantivos só aceita palavras que aparecem depois de artigo", () => {
    expect(substantivos("O servidor envia dados rápidos.", ["servidor", "envia"])).toEqual([
      "servidor",
    ]);
  });
});
