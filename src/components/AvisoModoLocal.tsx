"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { supabaseConfigurado } from "@/lib/supabase";
import { useAuth } from "./Provedores";

export function AvisoModoLocal() {
  const { sessao, carregando } = useAuth();
  const caminho = usePathname();
  if (carregando || sessao || caminho === "/" || caminho === "/entrar") return null;

  return (
    <div role="status" className="mx-auto mt-3 max-w-6xl px-3">
      <p className="flex items-start gap-2 rounded-2xl border border-ambar/30 bg-ambar-claro px-4 py-2.5 text-sm text-tinta">
        <span aria-hidden="true" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-ambar" />
        <span>
          {supabaseConfigurado ? (
            <>
              Você está usando sem login: seus dados ficam só neste navegador.{" "}
              <Link href="/entrar" className="font-semibold underline">
                Entre ou crie uma conta
              </Link>{" "}
              para salvar na nuvem.
            </>
          ) : (
            <>Modo local: os dados ficam salvos apenas neste navegador.</>
          )}
        </span>
      </p>
    </div>
  );
}
