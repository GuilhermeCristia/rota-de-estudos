"use client";

import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getSupabase, supabaseConfigurado } from "@/lib/supabase";

/* ---------- Acessibilidade ---------- */

export interface Preferencias {
  tema: "claro" | "escuro";
  contraste: "normal" | "alto";
  escala: number; // 1, 1.15, 1.3
}

const PREF_PADRAO: Preferencias = { tema: "claro", contraste: "normal", escala: 1 };
const CHAVE_PREF = "plano-estudos:preferencias";

const PrefContexto = createContext<{
  pref: Preferencias;
  setPref: (p: Partial<Preferencias>) => void;
}>({ pref: PREF_PADRAO, setPref: () => {} });

export const usePreferencias = () => useContext(PrefContexto);

/* ---------- Autenticação ---------- */

const AuthContexto = createContext<{
  sessao: Session | null;
  carregando: boolean;
  modoLocal: boolean;
  sair: () => Promise<void>;
}>({ sessao: null, carregando: true, modoLocal: true, sair: async () => {} });

export const useAuth = () => useContext(AuthContexto);

export function Provedores({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<Preferencias>(PREF_PADRAO);
  const [sessao, setSessao] = useState<Session | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [prefLida, setPrefLida] = useState(false);

  useEffect(() => {
    try {
      const salvo = localStorage.getItem(CHAVE_PREF);
      if (salvo) setPrefState({ ...PREF_PADRAO, ...JSON.parse(salvo) });
      else if (window.matchMedia("(prefers-color-scheme: dark)").matches)
        setPrefState({ ...PREF_PADRAO, tema: "escuro" });
    } catch {
      /* sem armazenamento */
    }
    setPrefLida(true);
  }, []);

  useEffect(() => {
    // o script em layout.tsx já aplicou o tema; só sobrescreve depois de ler a preferência
    if (!prefLida) return;
    const html = document.documentElement;
    html.dataset.tema = pref.tema;
    html.dataset.contraste = pref.contraste;
    html.style.setProperty("--escala-fonte", String(pref.escala));
  }, [pref, prefLida]);

  const setPref = (p: Partial<Preferencias>) => {
    setPrefState((atual) => {
      const novo = { ...atual, ...p };
      try {
        localStorage.setItem(CHAVE_PREF, JSON.stringify(novo));
      } catch {
        /* sem armazenamento */
      }
      return novo;
    });
  };

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) {
      setCarregando(false);
      return;
    }
    sb.auth.getSession().then(({ data }) => {
      setSessao(data.session);
      setCarregando(false);
    });
    const { data } = sb.auth.onAuthStateChange((_evento, s) => setSessao(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const sair = async () => {
    await getSupabase()?.auth.signOut();
  };

  return (
    <PrefContexto.Provider value={{ pref, setPref }}>
      <AuthContexto.Provider
        value={{ sessao, carregando, modoLocal: !supabaseConfigurado || !sessao, sair }}
      >
        {children}
      </AuthContexto.Provider>
    </PrefContexto.Provider>
  );
}
