"use client";

import { useMemo, useState, type CSSProperties } from "react";
import { embaralhar } from "@/lib/sorteio";
import type { Par } from "@/lib/jogos";
import {
  BarraJogo,
  formatarTempo,
  gradienteJogo,
  TelaResultado,
  useContagem,
  useCronometro,
  usePontosFlutuantes,
  type ResultadoJogo,
} from "./comum";

const POR_RODADA = 6;
// cada par acertado ganha uma cor e um número, nas duas peças
const CORES_PAR = ["#5b3df5", "#0e7fa6", "#0b7a53", "#b45309", "#be185d", "#7c3aed"];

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
  const ordemDefinicoes = useMemo(
    () =>
      embaralhar(
        pares.map((_, i) => i),
        semente + 1,
      ),
    [pares, semente],
  );
  const [termo, setTermo] = useState<number | null>(null);
  const [definicao, setDefinicao] = useState<number | null>(null);
  const [resolvidos, setResolvidos] = useState<number[]>([]); // ordem em que foram acertados
  const [erros, setErros] = useState(0);
  const [errado, setErrado] = useState<[number, number] | null>(null);
  const [aviso, setAviso] = useState("");
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const segundos = useCronometro(!resultado);
  const { lancar, camada } = usePontosFlutuantes();
  const pontosParciais = useContagem(Math.max(0, resolvidos.length * 100 - erros * 25));

  function tentar(t: number, d: number) {
    setTermo(null);
    setDefinicao(null);
    if (t === d) {
      const novos = [...resolvidos, t];
      setResolvidos(novos);
      setAviso(`Certo: ${pares[t].termo}.`);
      lancar("+100");
      if (novos.length === pares.length) {
        const r: ResultadoJogo = {
          pontos: Math.max(0, 100 * pares.length - 25 * erros + Math.max(0, 90 - segundos) * 3),
          acertos: pares.length,
          total: pares.length + erros,
          segundos,
        };
        setTimeout(() => {
          setResultado(r);
          aoTerminar(r);
        }, 450); // deixa ver o último par encaixar
      }
    } else {
      setErros((e) => e + 1);
      setErrado([t, d]);
      lancar("−25", "var(--vermelho)");
      setAviso(`"${pares[t].termo}" não combina com essa definição.`);
      setTimeout(() => setErrado(null), 420);
    }
  }

  if (resultado) {
    return (
      <TelaResultado
        jogo="pares"
        titulo="Ligue os pares"
        resultado={resultado}
        recordeAnterior={recorde}
        aoRepetir={aoRepetir}
        aoSair={aoSair}
      >
        <h3 className="font-bold">Os pares desta rodada</h3>
        <ul className="mt-2 space-y-2">
          {pares.map((p, i) => (
            <li
              key={p.termo}
              className="rounded-xl border-l-4 bg-papel p-3 text-sm"
              style={{ borderLeftColor: CORES_PAR[i % CORES_PAR.length] }}
            >
              <strong>{p.termo}:</strong> {p.definicao}
            </li>
          ))}
        </ul>
      </TelaResultado>
    );
  }

  const ordem = (i: number) => resolvidos.indexOf(i); // -1 = ainda não acertado
  const peca = (
    i: number,
    selecionado: boolean,
    lado: 0 | 1,
  ): { classe: string; estilo?: CSSProperties; cor?: string; n?: number } => {
    const n = ordem(i);
    if (n >= 0) {
      const cor = CORES_PAR[n % CORES_PAR.length];
      return {
        classe: "anim-estourar cursor-default",
        estilo: {
          borderColor: cor,
          background: `color-mix(in oklab, ${cor} 16%, var(--superficie))`,
        },
        cor,
        n,
      };
    }
    if (errado?.[lado] === i) return { classe: "anim-tremer border-vermelho bg-vermelho-claro" };
    if (selecionado)
      return {
        classe:
          "border-destaque bg-destaque-claro shadow-[0_0_0_4px_color-mix(in_oklab,var(--destaque)_25%,transparent)]",
      };
    return {
      classe: "border-linha bg-superficie hover:border-destaque/60 hover:bg-destaque-claro/40",
    };
  };
  const selo = (cor: string, n: number) => (
    <span
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white"
      style={{ background: cor }}
      aria-hidden="true"
    >
      {n + 1}
    </span>
  );

  return (
    <section className="cartao space-y-5" aria-label="Ligue os pares">
      <BarraJogo
        jogo="pares"
        titulo="Ligue os pares"
        placar={[
          ["Pontos", pontosParciais],
          ["Erros", erros],
          ["Tempo", formatarTempo(segundos)],
        ]}
        extra={camada}
        aoSair={aoSair}
      />
      <div className="flex items-center gap-3">
        <div
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-linha"
          role="progressbar"
          aria-label="Pares encontrados"
          aria-valuemin={0}
          aria-valuemax={pares.length}
          aria-valuenow={resolvidos.length}
        >
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{
              width: `${(resolvidos.length / pares.length) * 100}%`,
              background: gradienteJogo("pares"),
            }}
          />
        </div>
        <span className="text-sm font-bold tabular-nums">
          {resolvidos.length}/{pares.length}
        </span>
      </div>
      <p className="text-sm text-tinta-suave">
        Toque num conceito e depois na definição dele (ou o contrário).
      </p>
      <p aria-live="polite" className="sr-only">
        {aviso}
      </p>
      <div className="grid gap-4 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <ul className="space-y-2.5" aria-label="Conceitos">
          {pares.map((p, i) => {
            const e = peca(i, termo === i, 0);
            return (
              <li key={p.termo}>
                <button
                  type="button"
                  disabled={ordem(i) >= 0}
                  aria-pressed={termo === i}
                  onClick={() =>
                    definicao !== null ? tentar(i, definicao) : setTermo(termo === i ? null : i)
                  }
                  className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-bold shadow-sm transition ${e.classe}`}
                  style={e.estilo}
                >
                  {e.cor !== undefined && selo(e.cor, e.n!)}
                  {p.termo}
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="space-y-2.5" aria-label="Definições">
          {ordemDefinicoes.map((i) => {
            const e = peca(i, definicao === i, 1);
            return (
              <li key={i}>
                <button
                  type="button"
                  disabled={ordem(i) >= 0}
                  aria-pressed={definicao === i}
                  onClick={() =>
                    termo !== null ? tentar(termo, i) : setDefinicao(definicao === i ? null : i)
                  }
                  className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm shadow-sm transition ${e.classe}`}
                  style={e.estilo}
                >
                  {e.cor !== undefined && selo(e.cor, e.n!)}
                  {pares[i].definicao}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
