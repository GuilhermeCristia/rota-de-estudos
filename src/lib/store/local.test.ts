import { describe, expect, it } from "vitest";
import { StorageEmMemoria } from "@/test/storage";
import { CHAVE_LOCAL, adaptadorLocal } from "./local";

const materia = (nome: string) => ({ nome, peso: 1, cor: "#123456" });

describe("adaptadorLocal", () => {
  it("usa o Storage e o relógio recebidos", async () => {
    const storage = new StorageEmMemoria();
    const dados = adaptadorLocal(
      () => storage,
      () => new Date("2026-03-01T12:00:00.000Z"),
    );
    const id = await dados.adicionar("materia", materia("Direito"));
    expect(JSON.parse(storage.getItem(CHAVE_LOCAL)!)).toEqual({
      materia: [{ id, criado_em: "2026-03-01T12:00:00.000Z", dados: materia("Direito") }],
    });
  });

  it("sem Storage disponível (no servidor), lê vazio e não lança erro ao gravar", async () => {
    const dados = adaptadorLocal(() => {
      throw new ReferenceError("localStorage is not defined");
    });
    expect(await dados.listar("materia")).toEqual([]);
    await expect(dados.adicionar("materia", materia("Direito"))).resolves.toEqual(
      expect.any(String),
    );
  });

  it("dois adaptadores no mesmo Storage veem os mesmos dados", async () => {
    const storage = new StorageEmMemoria();
    await adaptadorLocal(() => storage).adicionar("materia", materia("Direito"));
    expect((await adaptadorLocal(() => storage).listar("materia"))[0].dados.nome).toBe("Direito");
  });
});
