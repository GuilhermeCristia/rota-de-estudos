"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "../supabase";
import type { MapaTipos, Registro, TipoRegistro } from "../tipos";
import type { AdaptadorDados } from "./adaptador";
import { adaptadorLocal } from "./local";
import { adaptadorSupabase } from "./supabase";

/*
 * Camada de dados única: usa a tabela `registros` do Supabase quando há login,
 * ou o localStorage do navegador no "modo local". As telas só usam esta interface;
 * os dois adaptadores ficam em ./local e ./supabase.
 */

const EVENTO = "plano-estudos:mudou";

/** Detalhe do evento de mudança: qual coleção mudou. */
interface Mudanca {
  tipo: TipoRegistro;
}

const local = adaptadorLocal();

/** Supabase com sessão aberta; sem Supabase configurado ou sem login, o modo local. */
async function adaptador(): Promise<AdaptadorDados> {
  const sb = getSupabase();
  if (!sb) return local;
  const { data } = await sb.auth.getSession();
  return data.session?.user ? adaptadorSupabase(sb) : local;
}

function avisar(tipo: TipoRegistro) {
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent<Mudanca>(EVENTO, { detail: { tipo } }));
}

export async function listar<K extends TipoRegistro>(tipo: K): Promise<Registro<MapaTipos[K]>[]> {
  return (await adaptador()).listar(tipo);
}

export async function adicionar<K extends TipoRegistro>(
  tipo: K,
  dados: MapaTipos[K],
): Promise<string> {
  const id = await (await adaptador()).adicionar(tipo, dados);
  avisar(tipo);
  return id;
}

export async function atualizar<K extends TipoRegistro>(tipo: K, id: string, dados: MapaTipos[K]) {
  await (await adaptador()).atualizar(tipo, id, dados);
  avisar(tipo);
}

export async function remover(tipo: TipoRegistro, id: string) {
  await (await adaptador()).remover(tipo, id);
  avisar(tipo);
}

/** Hook que carrega uma coleção e recarrega quando ela muda (ou quando a conta muda). */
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
    const aoMudar = (e: Event) => {
      const mudou = (e as CustomEvent<Mudanca | undefined>).detail?.tipo;
      if (!mudou || mudou === tipo) recarregar();
    };
    window.addEventListener(EVENTO, aoMudar);
    const sb = getSupabase();
    const sub = sb?.auth.onAuthStateChange(() => recarregar());
    return () => {
      window.removeEventListener(EVENTO, aoMudar);
      sub?.data.subscription.unsubscribe();
    };
  }, [recarregar, tipo]);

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
