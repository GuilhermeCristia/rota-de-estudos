import { describe, expect, it } from "vitest";
import { interpretarSaida } from "./saida";

const base = { titulo: "Biologia", tamanho: "curto" as const };

describe("interpretarSaida", () => {
  it("acha o JSON mesmo cercado de texto ou de markdown", () => {
    const saida =
      'Claro! ```json\n{"questoes":[{"enunciado":"E?","alternativas":["A","B"],"correta":0}]}\n```';
    expect(interpretarSaida(saida, { ...base, alvo: "questoes" })).toEqual({
      questoes: [{ enunciado: "E?", alternativas: ["A", "B"], correta: 0 }],
    });
  });

  it("lança erro quando não há JSON", () => {
    expect(() => interpretarSaida("não consegui", { ...base, alvo: "questoes" })).toThrow();
  });

  it("mapa: exige ramos e devolve síntese e conexões normalizadas", () => {
    expect(() =>
      interpretarSaida('{"mapa":{"texto":"Só a raiz"}}', { ...base, alvo: "mapa" }),
    ).toThrow("mapa vazio");
    const r = interpretarSaida(
      JSON.stringify({
        resumo: "  Síntese.  ",
        mapa: { texto: "Biologia", filhos: [{ texto: "Célula" }, { texto: "Tecido" }] },
        conexoes: [
          { de: "Célula", para: "Tecido", rotulo: "forma" },
          { de: "Célula", para: "Inexistente", rotulo: "x" },
        ],
      }),
      { ...base, alvo: "mapa" },
    );
    expect(r.resumo).toBe("Síntese.");
    expect(r.mapa.filhos?.map((f) => f.texto)).toEqual(["Célula", "Tecido"]);
    expect(r.conexoes).toHaveLength(1);
  });

  it("resumo: lança erro quando vem vazio", () => {
    expect(() => interpretarSaida("{}", { ...base, alvo: "resumo" })).toThrow("resumo vazio");
  });

  it("cartões: só os que têm pergunta", () => {
    const r = interpretarSaida(
      '{"cartoes":[{"frente":"O que é?","verso":"Isto."},{"frente":"Solto","verso":"x"}]}',
      { ...base, alvo: "cartoes" },
    );
    expect(r.cartoes.map((c) => c.frente)).toEqual(["O que é?"]);
  });
});
