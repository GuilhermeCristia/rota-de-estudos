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
    <div role="status" className="border-b border-linha bg-ambar-claro">
      <p className="mx-auto max-w-6xl px-4 py-2 text-sm">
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
      </p>
    </div>
  );
}
