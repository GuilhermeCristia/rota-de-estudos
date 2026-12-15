import { describe, expect, it } from "vitest";
import { falsificar, numerosProximos, substantivos } from ".";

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

describe("substantivos", () => {
  it("só aceita palavras que aparecem depois de artigo", () => {
    expect(substantivos("O servidor envia dados rápidos.", ["servidor", "envia"])).toEqual([
      "servidor",
    ]);
  });
});
