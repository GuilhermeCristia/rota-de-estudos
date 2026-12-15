"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "./supabase";
import type { MapaTipos, Registro, TipoRegistro } from "./tipos";

/*
 * Camada de dados única: usa a tabela `registros` do Supabase quando há login,
 * ou o localStorage do navegador no "modo local".
 */

const CHAVE_LOCAL = "plano-estudos:v1";
const EVENTO = "plano-estudos:mudou";

type BancoLocal = Record<string, Registro<unknown>[]>;

function lerLocal(): BancoLocal {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_LOCAL) || "{}");
  } catch {
    return {};
  }
}

function gravarLocal(banco: BancoLocal) {
  try {
    localStorage.setItem(CHAVE_LOCAL, JSON.stringify(banco));
  } catch {
    /* armazenamento indisponível */
  }
}

function novoId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function avisar() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO));
}

async function usuarioLogado() {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.user ?? null;
}

export async function listar<K extends TipoRegistro>(tipo: K): Promise<Registro<MapaTipos[K]>[]> {
  const sb = getSupabase();
  if (sb && (await usuarioLogado())) {
    const { data, error } = await sb
      .from("registros")
      .select("id, criado_em, dados")
      .eq("tipo", tipo)
      .order("criado_em", { ascending: true });
    if (error) throw error;
    return (data ?? []) as Registro<MapaTipos[K]>[];
  }
  return (lerLocal()[tipo] ?? []) as Registro<MapaTipos[K]>[];
}

export async function adicionar<K extends TipoRegistro>(
  tipo: K,
  dados: MapaTipos[K],
): Promise<string> {
  const sb = getSupabase();
  if (sb && (await usuarioLogado())) {
    const { data, error } = await sb
      .from("registros")
      .insert({ tipo, dados })
      .select("id")
      .single();
    if (error) throw error;
    avisar();
    return data.id as string;
  }
  const banco = lerLocal();
  const id = novoId();
  banco[tipo] = [...(banco[tipo] ?? []), { id, criado_em: new Date().toISOString(), dados }];
  gravarLocal(banco);
  avisar();
  return id;
}

export async function atualizar<K extends TipoRegistro>(tipo: K, id: string, dados: MapaTipos[K]) {
  const sb = getSupabase();
  if (sb && (await usuarioLogado())) {
    const { error } = await sb.from("registros").update({ dados }).eq("id", id);
    if (error) throw error;
  } else {
    const banco = lerLocal();
    banco[tipo] = (banco[tipo] ?? []).map((r) => (r.id === id ? { ...r, dados } : r));
    gravarLocal(banco);
  }
  avisar();
}

export async function remover(tipo: TipoRegistro, id: string) {
  const sb = getSupabase();
  if (sb && (await usuarioLogado())) {
    const { error } = await sb.from("registros").delete().eq("id", id);
    if (error) throw error;
  } else {
    const banco = lerLocal();
    banco[tipo] = (banco[tipo] ?? []).filter((r) => r.id !== id);
    gravarLocal(banco);
  }
  avisar();
}

/** Hook que carrega uma coleção e recarrega quando qualquer dado muda. */
export function useColecao<K extends TipoRegistro>(tipo: K) {
  const [itens, setItens] = useState<Registro<MapaTipos[K]>[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async () => {
    try {
      setItens(await listar(tipo));
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao carregar dados");
    } finally {
      setCarregando(false);
    }
  }, [tipo]);

  useEffect(() => {
    recarregar();
    window.addEventListener(EVENTO, recarregar);
    const sb = getSupabase();
    const sub = sb?.auth.onAuthStateChange(() => recarregar());
    return () => {
      window.removeEventListener(EVENTO, recarregar);
      sub?.data.subscription.unsubscribe();
    };
  }, [recarregar]);

  return { itens, carregando, erro, recarregar };
}

/** Perfil é um registro único. */
export function usePerfil() {
  const { itens, carregando } = useColecao("perfil");
  const registro = itens[itens.length - 1];
  const salvar = async (dados: MapaTipos["perfil"]) => {
    if (registro) await atualizar("perfil", registro.id, dados);
    else await adicionar("perfil", dados);
  };
  return { perfil: registro?.dados ?? null, carregando, salvar };
}
