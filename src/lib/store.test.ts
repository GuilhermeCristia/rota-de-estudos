import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StorageEmMemoria } from "@/test/storage";
import type { Materia } from "./tipos";

// sem Supabase configurado, o store usa o modo local (localStorage)
vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
const { adicionar, atualizar, listar, remover } = await import("./store");

const CHAVE = "plano-estudos:v1";
const EVENTO = "plano-estudos:mudou";

const materia = (nome: string): Materia => ({ nome, peso: 1, cor: "#123456" });

let storage: StorageEmMemoria;
let janela: EventTarget;

beforeEach(() => {
  storage = new StorageEmMemoria();
  janela = new EventTarget();
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", janela);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("store no modo local", () => {
  it("começa vazio", async () => {
    expect(await listar("materia")).toEqual([]);
  });

  it("adicionar devolve o id e lista na ordem de criação", async () => {
    const a = await adicionar("materia", materia("Direito"));
    const b = await adicionar("materia", materia("Português"));
    expect(a).not.toBe(b);
    const itens = await listar("materia");
    expect(itens.map((r) => [r.id, r.dados.nome])).toEqual([
      [a, "Direito"],
      [b, "Português"],
    ]);
    expect(Number.isNaN(Date.parse(itens[0].criado_em))).toBe(false);
  });

  it("separa as coleções por tipo", async () => {
    await adicionar("materia", materia("Direito"));
    await adicionar("anotacao", { materiaId: "m1", texto: "rever prazos", data: "2026-01-01" });
    expect(await listar("materia")).toHaveLength(1);
    expect((await listar("anotacao"))[0].dados.texto).toBe("rever prazos");
    expect(await listar("sessao")).toEqual([]);
  });

  it("atualizar troca os dados e mantém id e data de criação", async () => {
    const id = await adicionar("materia", materia("Direito"));
    const outro = await adicionar("materia", materia("Português"));
    const [antes] = await listar("materia");
    await atualizar("materia", id, materia("Direito Constitucional"));
    const itens = await listar("materia");
    expect(itens[0]).toEqual({ ...antes, dados: materia("Direito Constitucional") });
    expect(itens[1].id).toBe(outro);
    expect(itens[1].dados.nome).toBe("Português");
  });

  it("remover tira só o registro pedido", async () => {
    const id = await adicionar("materia", materia("Direito"));
    await adicionar("materia", materia("Português"));
    await remover("materia", id);
    expect((await listar("materia")).map((r) => r.dados.nome)).toEqual(["Português"]);
    await remover("materia", "nao-existe");
    expect(await listar("materia")).toHaveLength(1);
  });

  it("grava no formato que os navegadores dos usuários já têm", async () => {
    const id = await adicionar("materia", materia("Direito"));
    const banco = JSON.parse(storage.getItem(CHAVE)!);
    expect(banco).toEqual({
      materia: [{ id, criado_em: expect.any(String), dados: materia("Direito") }],
    });
  });

  it("lê dados gravados antes por outra versão do app", async () => {
    storage.setItem(
      CHAVE,
      JSON.stringify({
        materia: [
          { id: "antigo", criado_em: "2025-01-01T00:00:00.000Z", dados: materia("Lógica") },
        ],
      }),
    );
    expect(await listar("materia")).toEqual([
      { id: "antigo", criado_em: "2025-01-01T00:00:00.000Z", dados: materia("Lógica") },
    ]);
  });

  it("com o armazenamento corrompido, trata como vazio e volta a gravar", async () => {
    storage.setItem(CHAVE, "{não é json");
    expect(await listar("materia")).toEqual([]);
    await adicionar("materia", materia("Direito"));
    expect(await listar("materia")).toHaveLength(1);
  });

  it("com o armazenamento cheio, não lança erro (o dado só não persiste)", async () => {
    storage.cheio = true;
    await expect(adicionar("materia", materia("Direito"))).resolves.toEqual(expect.any(String));
    expect(await listar("materia")).toEqual([]);
  });

  it("o aviso diz qual coleção mudou", async () => {
    const tipos: unknown[] = [];
    janela.addEventListener(EVENTO, (e) => tipos.push((e as CustomEvent).detail?.tipo));
    const id = await adicionar("materia", materia("Direito"));
    await remover("materia", id);
    await adicionar("anotacao", { materiaId: "m1", texto: "rever", data: "2026-01-01" });
    expect(tipos).toEqual(["materia", "materia", "anotacao"]);
  });

  it("avisa as telas a cada gravação", async () => {
    const ouvinte = vi.fn();
    janela.addEventListener(EVENTO, ouvinte);
    const id = await adicionar("materia", materia("Direito"));
    await atualizar("materia", id, materia("Direito Penal"));
    await remover("materia", id);
    expect(ouvinte).toHaveBeenCalledTimes(3);
    await listar("materia");
    expect(ouvinte).toHaveBeenCalledTimes(3);
  });
});
