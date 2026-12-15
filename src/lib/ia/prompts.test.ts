import { describe, expect, it } from "vitest";
import type { PedidoIa } from "@/lib/limiteIa";
import { montarPrompt, quantidadeDeCartoes } from "./prompts";

const pedido: PedidoIa = {
  alvo: "questoes",
  texto: "A fotossíntese converte luz em energia química. ".repeat(10),
  titulo: "Biologia",
  quantidade: 7,
  modo: "concurseiro",
  tamanho: "curto",
};

describe("montarPrompt", () => {
  it("preenche todos os campos das instruções", () => {
    for (const alvo of ["mapa", "questoes", "resumo", "cartoes"] as const) {
      const { sistema } = montarPrompt({ ...pedido, alvo });
      expect(sistema).not.toMatch(/\{(PUBLICO|QTD|ESTILO|TAMANHO)\}/);
    }
  });

  it("questões: a quantidade pedida, no estilo do modo", () => {
    const concurso = montarPrompt(pedido).sistema;
    expect(concurso).toContain("exatamente 7 questões");
    expect(concurso).toContain("bancas de concurso");
    expect(concurso).toContain("concurseiros");
    const faculdade = montarPrompt({ ...pedido, modo: "universitario" }).sistema;
    expect(faculdade).toContain("provas universitárias");
  });

  it("resumo: o tamanho escolhido", () => {
    expect(montarPrompt({ ...pedido, alvo: "resumo", tamanho: "detalhado" }).sistema).toContain(
      "Tamanho: detalhado",
    );
  });

  it("a mensagem do usuário traz o título e o texto", () => {
    expect(montarPrompt(pedido).usuario).toBe(
      `Título do material: Biologia\n\nTexto:\n${pedido.texto}`,
    );
  });
});

describe("quantidadeDeCartoes", () => {
  it("um a cada 220 caracteres, entre 8 e 40", () => {
    expect(quantidadeDeCartoes("x".repeat(200))).toBe(8);
    expect(quantidadeDeCartoes("x".repeat(220 * 20))).toBe(20);
    expect(quantidadeDeCartoes("x".repeat(220 * 100))).toBe(40);
    expect(
      montarPrompt({ ...pedido, alvo: "cartoes", texto: "x".repeat(220 * 20) }).sistema,
    ).toContain("Até 20 cartões");
  });
});
