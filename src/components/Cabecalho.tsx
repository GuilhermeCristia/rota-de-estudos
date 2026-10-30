"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { supabaseConfigurado } from "@/lib/supabase";
import { useAuth, usePreferencias } from "./Provedores";

const LINKS = [
  { href: "/painel", rotulo: "Painel" },
  { href: "/plano", rotulo: "Plano" },
  { href: "/estudar", rotulo: "Estudar" },
  { href: "/materiais", rotulo: "Mapas mentais" },
  { href: "/questionarios", rotulo: "Questionários" },
  { href: "/evolucao", rotulo: "Evolução" },
];

export function Cabecalho() {
  const caminho = usePathname();
  const { sessao, sair } = useAuth();
  const { pref, setPref } = usePreferencias();
  const [menuAberto, setMenuAberto] = useState(false);
  const [a11yAberto, setA11yAberto] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-linha bg-papel/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-titulo text-xl font-semibold" aria-label="Rota de Estudos, página inicial">
          <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
            <circle cx="16" cy="16" r="15" fill="var(--destaque)" />
            <path d="M9 21c3-8 11-8 14-10M9 21l4 1M23 11l-1 4" stroke="var(--papel)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          </svg>
          Rota de Estudos
        </Link>

        <nav aria-label="Principal" className="ml-auto hidden lg:block">
          <ul className="flex items-center gap-1">
            {LINKS.map((l) => {
              const ativo = caminho.startsWith(l.href);
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={ativo ? "page" : undefined}
                    className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                      ativo ? "bg-destaque-claro text-destaque-forte" : "text-tinta-suave hover:text-tinta"
                    }`}
                  >
                    {l.rotulo}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-2">
          <div className="relative">
            <button
              type="button"
              className="btn-secundario px-3"
              aria-expanded={a11yAberto}
              aria-controls="painel-acessibilidade"
              onClick={() => setA11yAberto((v) => !v)}
            >
              <span aria-hidden="true">Aa</span>
              <span className="sr-only">Opções de acessibilidade</span>
            </button>
            {a11yAberto && (
              <div id="painel-acessibilidade" className="cartao absolute right-0 mt-2 w-72 space-y-4 shadow-lg" role="group" aria-label="Acessibilidade">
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
                        className={pref.escala === o.v ? "btn-primario flex-1" : "btn-secundario flex-1"}
                      >
                        {o.r}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="flex items-center justify-between gap-3">
                  <span className="font-semibold">Tema escuro</span>
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={pref.tema === "escuro"}
                    onChange={(e) => setPref({ tema: e.target.checked ? "escuro" : "claro" })}
                  />
                </label>
                <label className="flex items-center justify-between gap-3">
                  <span className="font-semibold">Alto contraste</span>
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={pref.contraste === "alto"}
                    onChange={(e) => setPref({ contraste: e.target.checked ? "alto" : "normal" })}
                  />
                </label>
              </div>
            )}
          </div>

          {supabaseConfigurado &&
            (sessao ? (
              <button type="button" className="btn-secundario hidden sm:inline-flex" onClick={sair}>
                Sair
              </button>
            ) : (
              <Link href="/entrar" className="btn-primario hidden sm:inline-flex">
                Entrar
              </Link>
            ))}

          <button
            type="button"
            className="btn-secundario px-3 lg:hidden"
            aria-expanded={menuAberto}
            aria-controls="menu-movel"
            onClick={() => setMenuAberto((v) => !v)}
          >
            <span aria-hidden="true">☰</span>
            <span className="sr-only">Menu</span>
          </button>
        </div>
      </div>

      {menuAberto && (
        <nav id="menu-movel" aria-label="Principal (celular)" className="border-t border-linha px-4 pb-4 lg:hidden">
          <ul className="grid gap-1 pt-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => setMenuAberto(false)}
                  aria-current={caminho.startsWith(l.href) ? "page" : undefined}
                  className="block rounded-lg px-3 py-3 font-semibold hover:bg-destaque-claro"
                >
                  {l.rotulo}
                </Link>
              </li>
            ))}
            {supabaseConfigurado && (
              <li>
                {sessao ? (
                  <button type="button" onClick={sair} className="block w-full rounded-lg px-3 py-3 text-left font-semibold hover:bg-destaque-claro">
                    Sair
                  </button>
                ) : (
                  <Link href="/entrar" className="block rounded-lg px-3 py-3 font-semibold hover:bg-destaque-claro">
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
