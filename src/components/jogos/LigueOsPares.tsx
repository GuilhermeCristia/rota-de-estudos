"use client";

import { useMemo, useState } from "react";
import { embaralhar } from "@/lib/gerador";
import type { Par } from "@/lib/jogos";
import { BarraJogo, formatarTempo, TelaResultado, useCronometro, type ResultadoJogo } from "./comum";

const POR_RODADA = 6;

/**
 * Ligue cada conceito à sua definição. Pontos: 100 por par, −25 por erro e
 * bônus de 3 por segundo abaixo de 90 s.
 */
export function LigueOsPares({
  pares: todos,
  semente,
  recorde,
  aoTerminar,
  aoRepetir,
  aoSair,
}: {
  pares: Par[];
  semente: number;
  recorde: number;
  aoTerminar: (r: ResultadoJogo) => void;
  aoRepetir: () => void;
  aoSair: () => void;
}) {
  const pares = useMemo(() => embaralhar(todos, semente).slice(0, POR_RODADA), [todos, semente]);
  const ordemDefinicoes = useMemo(() => embaralhar(pares.map((_, i) => i), semente + 1), [pares, semente]);
  const [termo, setTermo] = useState<number | null>(null);
  const [definicao, setDefinicao] = useState<number | null>(null);
  const [resolvidos, setResolvidos] = useState<Set<number>>(new Set());
  const [erros, setErros] = useState(0);
  const [errado, setErrado] = useState<[number, number] | null>(null);
  const [aviso, setAviso] = useState("");
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const segundos = useCronometro(!resultado);

  function tentar(t: number, d: number) {
    setTermo(null);
    setDefinicao(null);
    if (t === d) {
      const novos = new Set(resolvidos).add(t);
      setResolvidos(novos);
      setAviso(`Certo: ${pares[t].termo}.`);
      if (novos.size === pares.length) {
        const r: ResultadoJogo = {
          pontos: Math.max(0, 100 * pares.length - 25 * erros + Math.max(0, 90 - segundos) * 3),
          acertos: pares.length,
          total: pares.length + erros,
          segundos,
        };
        setResultado(r);
        aoTerminar(r);
      }
    } else {
      setErros((e) => e + 1);
      setErrado([t, d]);
      setAviso(`"${pares[t].termo}" não combina com essa definição.`);
      setTimeout(() => setErrado(null), 700);
    }
  }

  if (resultado) {
    return (
      <TelaResultado titulo="Ligue os pares" resultado={resultado} recordeAnterior={recorde} aoRepetir={aoRepetir} aoSair={aoSair}>
        <h3 className="font-bold">Os pares desta rodada</h3>
        <ul className="mt-2 space-y-2">
          {pares.map((p) => (
            <li key={p.termo} className="rounded-xl bg-papel p-3 text-sm">
              <strong>{p.termo}:</strong> {p.definicao}
            </li>
          ))}
        </ul>
      </TelaResultado>
    );
  }

  const estilo = (i: number, selecionado: boolean, lado: 0 | 1) =>
    resolvidos.has(i)
      ? "border-verde bg-verde-claro text-verde opacity-70"
      : errado?.[lado] === i
        ? "border-vermelho bg-vermelho-claro animate-pulse"
        : selecionado
          ? "border-destaque bg-destaque-claro"
          : "border-linha hover:border-destaque/60";

  return (
    <section className="cartao space-y-5" aria-label="Ligue os pares">
      <BarraJogo
        titulo="Ligue os pares"
        placar={[
          ["Pares", `${resolvidos.size}/${pares.length}`],
          ["Erros", erros],
          ["Tempo", formatarTempo(segundos)],
        ]}
        aoSair={aoSair}
      />
      <p className="text-sm text-tinta-suave">Escolha um conceito e depois a definição dele (ou o contrário).</p>
      <p aria-live="polite" className="sr-only">
        {aviso}
      </p>
      <div className="grid gap-4 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <ul className="space-y-2" aria-label="Conceitos">
          {pares.map((p, i) => (
            <li key={p.termo}>
              <button
                type="button"
                disabled={resolvidos.has(i)}
                aria-pressed={termo === i}
                onClick={() => (definicao !== null ? tentar(i, definicao) : setTermo(termo === i ? null : i))}
                className={`w-full rounded-2xl border-2 px-4 py-3 text-left font-bold transition ${estilo(i, termo === i, 0)}`}
              >
                {p.termo}
              </button>
            </li>
          ))}
        </ul>
        <ul className="space-y-2" aria-label="Definições">
          {ordemDefinicoes.map((i) => (
            <li key={i}>
              <button
                type="button"
                disabled={resolvidos.has(i)}
                aria-pressed={definicao === i}
                onClick={() => (termo !== null ? tentar(termo, i) : setDefinicao(definicao === i ? null : i))}
                className={`w-full rounded-2xl border-2 px-4 py-3 text-left text-sm transition ${estilo(i, definicao === i, 1)}`}
              >
                {pares[i].definicao}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
