import type { SupabaseClient } from "@supabase/supabase-js";
import type { MapaTipos, Registro, TipoRegistro } from "../tipos";
import type { AdaptadorDados } from "./adaptador";

/** Registros na tabela `registros` (tipo + dados jsonb), já filtrados pelo usuário via RLS. */
export function adaptadorSupabase(sb: SupabaseClient): AdaptadorDados {
  return {
    async listar<K extends TipoRegistro>(tipo: K) {
      const { data, error } = await sb
        .from("registros")
        .select("id, criado_em, dados")
        .eq("tipo", tipo)
        .order("criado_em", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Registro<MapaTipos[K]>[];
    },
    async adicionar(tipo, dados) {
      const { data, error } = await sb
        .from("registros")
        .insert({ tipo, dados })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    async atualizar(_tipo, id, dados) {
      const { error } = await sb.from("registros").update({ dados }).eq("id", id);
      if (error) throw error;
    },
    async remover(_tipo, id) {
      const { error } = await sb.from("registros").delete().eq("id", id);
      if (error) throw error;
    },
  };
}
