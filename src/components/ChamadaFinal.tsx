"use client";

import Link from "next/link";
import { supabaseConfigurado } from "@/lib/supabase";
import { useAuth } from "./Provedores";

/** Convite para começar/criar conta no fim da home. Some para quem já entrou na conta. */
export function ChamadaFinal() {
  const { sessao, carregando } = useAuth();
  if (carregando || sessao) return null;

  return (
    <section
      aria-labelledby="cta"
      className="relative overflow-hidden rounded-[2rem] px-6 py-12 text-center text-white sm:px-12"
      style={{ background: "linear-gradient(120deg, #4325d6 0%, #7c3aed 55%, #b4440a 100%)" }}
    >
      <div
        aria-hidden="true"
        className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-white/10"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-white/10"
      />
      <h2
        id="cta"
        className="relative font-titulo text-3xl font-extrabold tracking-tight sm:text-4xl"
      >
        Sua próxima prova já tem rota.
      </h2>
      <p className="relative mx-auto mt-3 max-w-xl text-white/90">
        Comece agora, sem cadastro.
        {supabaseConfigurado
          ? " Quando quiser, crie uma conta para sincronizar entre aparelhos."
          : " Seus dados ficam salvos neste navegador."}
      </p>
      <Link
        href="/plano"
        className="relative mt-6 inline-flex min-h-12 items-center gap-2 rounded-2xl bg-white px-7 font-bold text-[#4325d6] transition hover:shadow-[0_12px_28px_-10px_rgb(0_0_0/0.55)]"
      >
        Começar agora <span aria-hidden="true">→</span>
      </Link>
    </section>
  );
}
