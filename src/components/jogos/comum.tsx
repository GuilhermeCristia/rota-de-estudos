"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Partida } from "@/lib/tipos";

/** O que cada jogo devolve ao terminar; o hub completa com jogo, título e data. */
export type ResultadoJogo = Pick<Partida, "pontos" | "acertos" | "total" | "segundos" | "maiorCombo">;

export function useCronometro(ativo: boolean) {
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [ativo]);
  return segundos;
}

export function formatarTempo(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function BarraJogo({ titulo, placar, aoSair }: { titulo: string; placar: [string, ReactNode][]; aoSair: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn-secundario min-h-9 text-sm" onClick={aoSair}>
        ← Sair
      </button>
      <h2 className="font-titulo text-xl font-bold">{titulo}</h2>
      <dl className="ml-auto flex gap-2">
        {placar.map(([rotulo, valor]) => (
          <div key={rotulo} className="rounded-xl bg-destaque-claro px-3 py-1 text-center">
            <dt className="text-[0.7rem] font-semibold uppercase tracking-wide text-tinta-suave">{rotulo}</dt>
            <dd className="font-titulo text-lg font-extrabold leading-tight text-destaque-forte">{valor}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function TelaResultado({
  titulo,
  resultado,
  recordeAnterior,
  aoRepetir,
  aoSair,
  children,
}: {
  titulo: string;
  resultado: ResultadoJogo;
  recordeAnterior: number;
  aoRepetir: () => void;
  aoSair: () => void;
  children?: ReactNode; // revisão dos erros
}) {
  const recorde = resultado.pontos > recordeAnterior && resultado.pontos > 0;
  const pct = resultado.total ? Math.round((resultado.acertos / resultado.total) * 100) : 0;
  return (
    <section className="cartao surgir space-y-5 text-center" aria-labelledby="titulo-resultado">
      <p className="sobrelinha">{titulo}</p>
      <h2 id="titulo-resultado" className="font-titulo text-5xl font-extrabold tracking-tight">
        <span className="texto-gradiente">{resultado.pontos}</span> <span className="text-2xl text-tinta-suave">pontos</span>
      </h2>
      <p role="status" className={recorde ? "font-bold text-ambar" : "text-tinta-suave"}>
        {recorde ? "Novo recorde!" : recordeAnterior > 0 ? `Seu recorde: ${recordeAnterior} pontos` : "Primeira partida registrada."}
      </p>
      <dl className="mx-auto grid max-w-md grid-cols-3 gap-2">
        {[
          ["Acertos", `${resultado.acertos}/${resultado.total}`],
          ["Aproveitamento", `${pct}%`],
          [resultado.maiorCombo ? "Maior combo" : "Tempo", resultado.maiorCombo ? `×${resultado.maiorCombo}` : formatarTempo(resultado.segundos)],
        ].map(([r, v]) => (
          <div key={r} className="rounded-2xl bg-papel p-3">
            <dt className="text-xs text-tinta-suave">{r}</dt>
            <dd className="font-titulo text-xl font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn-primario" onClick={aoRepetir}>
          Jogar de novo
        </button>
        <button type="button" className="btn-secundario" onClick={aoSair}>
          Escolher outro jogo
        </button>
      </div>
      {children && <div className="text-left">{children}</div>}
    </section>
  );
}
