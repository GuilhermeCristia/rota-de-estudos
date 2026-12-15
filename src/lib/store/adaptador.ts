import type { MapaTipos, Registro, TipoRegistro } from "../tipos";

/**
 * Onde os registros ficam guardados. Há dois: o localStorage (modo local) e a tabela
 * `registros` do Supabase (com login). O store escolhe um a cada chamada.
 */
export interface AdaptadorDados {
  listar<K extends TipoRegistro>(tipo: K): Promise<Registro<MapaTipos[K]>[]>;
  adicionar<K extends TipoRegistro>(tipo: K, dados: MapaTipos[K]): Promise<string>;
  atualizar<K extends TipoRegistro>(tipo: K, id: string, dados: MapaTipos[K]): Promise<void>;
  remover(tipo: TipoRegistro, id: string): Promise<void>;
}
