import { describe, expect, it } from "vitest";
import { embaralhar } from "./sorteio";

describe("embaralhar", () => {
  const lista = [1, 2, 3, 4, 5, 6, 7, 8];

  it("é determinístico para a mesma semente e não altera a lista original", () => {
    expect(embaralhar(lista, 42)).toEqual(embaralhar(lista, 42));
    expect(lista).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("mantém os mesmos elementos", () => {
    expect([...embaralhar(lista, 7)].sort()).toEqual(lista);
  });

  it("muda a ordem com sementes diferentes", () => {
    expect(embaralhar(lista, 1)).not.toEqual(embaralhar(lista, 2));
  });
});
