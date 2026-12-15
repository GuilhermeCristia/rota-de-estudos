"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { usePerfil } from "@/lib/store";
import { supabaseConfigurado } from "@/lib/supabase";
import { Avatar } from "./Avatar";
import { useAuth, usePreferencias } from "./Provedores";

const LINKS = [
  { href: "/painel", rotulo: "Painel" },
  { href: "/plano", rotulo: "Plano" },
  { href: "/estudar", rotulo: "Estudar" },
  { href: "/gerar", rotulo: "Gerar" },
  { href: "/materiais", rotulo: "Mapas mentais" },
  { href: "/resumos", rotulo: "Resumos" },
  { href: "/questionarios", rotulo: "Questionários" },
  { href: "/jogos", rotulo: "Jogos" },
];

export function Logo() {
  return (
    // mesmo desenho de src/app/icon.svg (favicon): a rota que chega à bandeira
    <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="logo-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#5b3df5" />
          <stop offset="0.55" stopColor="#8a3ffc" />
          <stop offset="1" stopColor="#e8590c" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#logo-grad)" />
      <path
        d="M8.5 25C8.5 18 20 22 20 15.5V6.5"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8.5" cy="25" r="2.7" fill="#fff" />
      <path d="M20.6 5.6h5.9l-1.7 2.8 1.7 2.8h-5.9z" fill="#fff" />
    </svg>
  );
}

export function Cabecalho() {
  const caminho = usePathname();
  const { sessao, sair } = useAuth();
  const { perfil } = usePerfil();
  const { pref, setPref } = usePreferencias();
  const [menuAberto, setMenuAberto] = useState(false);
  const [a11yAberto, setA11yAberto] = useState(false);

  useEffect(() => {
    setMenuAberto(false);
    setA11yAberto(false);
  }, [caminho]);

  useEffect(() => {
    const fechar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuAberto(false);
        setA11yAberto(false);
      }
    };
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, []);

  const nomeExibido = perfil?.nome || sessao?.user.email;
  const mostrarAvatar = Boolean(perfil || sessao);

  return (
    <header className="sticky top-0 z-30 px-3 pt-3">
      <div className="cartao mx-auto flex max-w-6xl items-center gap-3 rounded-2xl px-3 py-2 sm:px-4 sm:py-2">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-titulo text-lg font-bold tracking-tight text-tinta"
          aria-label="Rota de Estudos, página inicial"
        >
          <Logo />
          <span className="hidden whitespace-nowrap sm:inline">Rota de Estudos</span>
        </Link>

        <nav aria-label="Principal" className="ml-auto hidden xl:block">
          <ul className="flex items-center gap-0.5">
            {LINKS.map((l) => {
              const ativo = caminho.startsWith(l.href);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={ativo ? "page" : undefined}
                    className={`rounded-xl px-2.5 py-2 text-sm font-semibold whitespace-nowrap transition ${
                      ativo
                        ? "bg-destaque-claro text-destaque-forte"
                        : "text-tinta-suave hover:bg-destaque-claro/60 hover:text-tinta"
                    }`}
                  >
                    {l.rotulo}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2 xl:ml-1">
          <div className="relative">
            <button
              type="button"
              className="btn-secundario min-h-10 rounded-xl px-3"
              aria-expanded={a11yAberto}
              aria-controls="painel-acessibilidade"
              onClick={() => setA11yAberto((v) => !v)}
            >
              <span aria-hidden="true">Aa</span>
              <span className="sr-only">Opções de acessibilidade</span>
            </button>
            {a11yAberto && (
              <div
                id="painel-acessibilidade"
                className="surgir absolute right-0 mt-2 w-72"
                role="group"
                aria-label="Acessibilidade"
              >
                <PainelAcessibilidade pref={pref} setPref={setPref} />
              </div>
            )}
          </div>

          {mostrarAvatar ? (
            <Link
              href="/perfil"
              aria-current={caminho.startsWith("/perfil") ? "page" : undefined}
              className={`rounded-full p-0.5 transition hover:scale-105 ${caminho.startsWith("/perfil") ? "ring-2 ring-destaque" : ""}`}
            >
              <Avatar nome={nomeExibido} cor={perfil?.avatarCor} tamanho={38} />
              <span className="sr-only">Meu perfil</span>
            </Link>
          ) : (
            supabaseConfigurado && (
              <Link
                href="/entrar"
                className="btn-primario hidden min-h-10 rounded-xl sm:inline-flex"
              >
                Entrar
              </Link>
            )
          )}

          <button
            type="button"
            className="btn-secundario min-h-10 rounded-xl px-3 xl:hidden"
            aria-expanded={menuAberto}
            aria-controls="menu-movel"
            onClick={() => setMenuAberto((v) => !v)}
          >
            <span aria-hidden="true">{menuAberto ? "✕" : "☰"}</span>
            <span className="sr-only">Menu</span>
          </button>
        </div>
      </div>

      {menuAberto && (
        <nav
          id="menu-movel"
          aria-label="Principal (celular)"
          className="cartao surgir mx-auto mt-2 max-w-6xl rounded-2xl p-2 xl:hidden"
        >
          <ul className="grid gap-1">
            {[...LINKS, { href: "/perfil", rotulo: "Meu perfil" }].map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={caminho.startsWith(l.href) ? "page" : undefined}
                  className={`block rounded-xl px-3 py-3 font-semibold ${
                    caminho.startsWith(l.href)
                      ? "bg-destaque-claro text-destaque-forte"
                      : "hover:bg-destaque-claro"
                  }`}
                >
                  {l.rotulo}
                </Link>
              </li>
            ))}
            {supabaseConfigurado && (
              <li className="border-t border-linha pt-1">
                {sessao ? (
                  <button
                    type="button"
                    onClick={sair}
                    className="block w-full rounded-xl px-3 py-3 text-left font-semibold text-vermelho hover:bg-vermelho-claro"
                  >
                    Sair
                  </button>
                ) : (
                  <Link
                    href="/entrar"
                    className="block rounded-xl px-3 py-3 font-semibold text-destaque hover:bg-destaque-claro"
                  >
                    Entrar
                  </Link>
                )}
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}

type Prefs = ReturnType<typeof usePreferencias>;

/** Controles de acessibilidade, usados no cabeçalho e na página de perfil. */
export function PainelAcessibilidade({
  pref,
  setPref,
  embutido = false,
}: Prefs & { embutido?: boolean }) {
  return (
    <div
      className={embutido ? "space-y-4" : "cartao space-y-4 rounded-2xl"}
      style={embutido ? undefined : { boxShadow: "var(--sombra-forte)" }}
    >
      <fieldset>
        <legend className="rotulo">Tamanho do texto</legend>
        <div className="flex gap-2">
          {[
            { v: 1, r: "A", n: "Normal" },
            { v: 1.15, r: "A+", n: "Grande" },
            { v: 1.3, r: "A++", n: "Muito grande" },
          ].map((o) => (
            <button
              key={o.v}
              type="button"
              aria-pressed={pref.escala === o.v}
              aria-label={o.n}
              onClick={() => setPref({ escala: o.v })}
              className={
                pref.escala === o.v ? "btn-primario flex-1 px-2" : "btn-secundario flex-1 px-2"
              }
            >
              {o.r}
            </button>
          ))}
        </div>
      </fieldset>
      <Interruptor
        rotulo="Tema escuro"
        ligado={pref.tema === "escuro"}
        onChange={(v) => setPref({ tema: v ? "escuro" : "claro" })}
      />
      <Interruptor
        rotulo="Alto contraste"
        ligado={pref.contraste === "alto"}
        onChange={(v) => setPref({ contraste: v ? "alto" : "normal" })}
      />
    </div>
  );
}

function Interruptor({
  rotulo,
  ligado,
  onChange,
}: {
  rotulo: string;
  ligado: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      onClick={() => onChange(!ligado)}
      className="flex w-full items-center justify-between gap-3 rounded-xl py-1 text-left font-semibold"
    >
      {rotulo}
      <span
        aria-hidden="true"
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 transition ${
          ligado ? "border-destaque bg-destaque" : "border-linha bg-linha"
        }`}
      >
        <span
          className={`absolute h-5 w-5 rounded-full bg-superficie shadow transition-all ${ligado ? "left-[1.35rem]" : "left-0.5"}`}
        />
      </span>
    </button>
  );
}
