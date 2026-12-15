import type { MapaTipos, Registro, TipoRegistro } from "../tipos";
import type { AdaptadorDados } from "./adaptador";

/** Chave do localStorage com todos os registros do modo local (formato já gravado nos navegadores). */
export const CHAVE_LOCAL = "plano-estudos:v1";

type BancoLocal = Record<string, Registro<unknown>[]>;

function idAleatorio() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/**
 * Registros num único JSON do Storage, separados por tipo. Sem Storage disponível (no
 * servidor) ou com o JSON corrompido, lê como vazio; se não der para gravar (cota cheia),
 * o dado só não persiste.
 */
export function adaptadorLocal(
  storage: () => Storage = () => localStorage,
  agora: () => Date = () => new Date(),
): AdaptadorDados {
  function ler(): BancoLocal {
    try {
      return JSON.parse(storage().getItem(CHAVE_LOCAL) || "{}");
    } catch {
      return {};
    }
  }

  function gravar(banco: BancoLocal) {
    try {
      storage().setItem(CHAVE_LOCAL, JSON.stringify(banco));
    } catch {
      /* armazenamento indisponível */
    }
  }

  return {
    async listar<K extends TipoRegistro>(tipo: K) {
      return (ler()[tipo] ?? []) as Registro<MapaTipos[K]>[];
    },
    async adicionar(tipo, dados) {
      const banco = ler();
      const id = idAleatorio();
      banco[tipo] = [...(banco[tipo] ?? []), { id, criado_em: agora().toISOString(), dados }];
      gravar(banco);
      return id;
    },
    async atualizar(tipo, id, dados) {
      const banco = ler();
      banco[tipo] = (banco[tipo] ?? []).map((r) => (r.id === id ? { ...r, dados } : r));
      gravar(banco);
    },
    async remover(tipo, id) {
      const banco = ler();
      banco[tipo] = (banco[tipo] ?? []).filter((r) => r.id !== id);
      gravar(banco);
    },
  };
}
