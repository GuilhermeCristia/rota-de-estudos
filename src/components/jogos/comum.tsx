"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Jogo, Partida } from "@/lib/tipos";

/** O que cada jogo devolve ao terminar; o hub completa com jogo, título e data. */
export type ResultadoJogo = Pick<
  Partida,
  "pontos" | "acertos" | "total" | "segundos" | "maiorCombo"
>;

/*
 * Identidade de cada jogo: gradiente (texto branco sobre ele passa de 4,5:1),
 * ícone e duração estimada. Usada no hub, na barra do jogo e no resultado.
 */
export const IDENTIDADE: Record<Jogo, { de: string; ate: string; icone: string; duracao: string }> =
  {
    pares: {
      de: "#5b3df5",
      ate: "#7c3aed",
      icone: "M7 7h4v4H7zM13 13h4v4h-4zM11 9h2a2 2 0 0 1 2 2v2",
      duracao: "~1 min",
    },
    relampago: {
      de: "#b4440a",
      ate: "#be185d",
      icone: "M13 2L4 14h7l-1 8 9-12h-7z",
      duracao: "60 s",
    },
    montar: {
      de: "#0e7490",
      ate: "#0369a1",
      icone:
        "M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 5h4v4H5zM15 5h4v4h-4zM5 15h4v4H5zM15 15h4v4h-4z",
      duracao: "~2 min",
    },
    flashcards: {
      de: "#0b7a53",
      ate: "#15803d",
      icone: "M4 7h11v12H4zM8 4h12v12",
      duracao: "5–10 min",
    },
    masmorra: {
      de: "#3d2a78",
      ate: "#29366f",
      icone: "M5 21V9l7-5 7 5v12M9 21v-7h6v7",
      duracao: "~5 min",
    },
    corrida: {
      de: "#1d6b4a",
      ate: "#a5344a",
      icone: "M4 17h16M4 7h16M15 4l5 3-5 3M9 14l-5 3 5 3",
      duracao: "~3 min",
    },
    defesa: {
      de: "#7a3a1f",
      ate: "#5d275d",
      icone: "M5 4h5v16H5zM14 4h5v16h-5zM10 8h4",
      duracao: "~3 min",
    },
    horta: {
      de: "#176a4a",
      ate: "#257179",
      icone: "M12 21v-9M12 12c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5z",
      duracao: "5–10 min",
    },
  };

export const gradienteJogo = (j: Jogo) =>
  `linear-gradient(135deg, ${IDENTIDADE[j].de}, ${IDENTIDADE[j].ate})`;

export function IconeJogo({ jogo, tamanho = 24 }: { jogo: Jogo; tamanho?: number }) {
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={IDENTIDADE[jogo].icone} />
    </svg>
  );
}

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

/** Número que "rola" até o valor (placar e resultado); respeita reduzir movimento. */
export function useContagem(alvo: number, duracao = 700) {
  const [valor, setValor] = useState(alvo);
  const anterior = useRef(alvo);
  useEffect(() => {
    const de = anterior.current;
    anterior.current = alvo;
    if (de === alvo || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValor(alvo);
      return;
    }
    const inicio = performance.now();
    let quadro = 0;
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / duracao);
      setValor(Math.round(de + (alvo - de) * (1 - Math.pow(1 - t, 3))));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [alvo, duracao]);
  return valor;
}

/** "+20" que sobe e some sobre o placar a cada acerto. */
export function usePontosFlutuantes() {
  const [itens, setItens] = useState<{ id: number; texto: string; cor: string }[]>([]);
  const lancar = (texto: string, cor = "var(--verde)") => {
    const id = Date.now() + Math.random();
    setItens((l) => [...l, { id, texto, cor }]);
    setTimeout(() => setItens((l) => l.filter((x) => x.id !== id)), 900);
  };
  const camada = (
    <span aria-hidden="true">
      {itens.map((p) => (
        <span key={p.id} className="pontos-flutuantes font-titulo text-lg" style={{ color: p.cor }}>
          {p.texto}
        </span>
      ))}
    </span>
  );
  return { lancar, camada };
}

export function BarraJogo({
  jogo,
  titulo,
  placar,
  aoSair,
  extra,
}: {
  jogo: Jogo;
  titulo: string;
  placar: [string, ReactNode][];
  aoSair: () => void;
  extra?: ReactNode; // ex.: pontos flutuantes sobre o placar
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" className="btn-secundario min-h-9 px-3 text-sm" onClick={aoSair}>
        ← Sair
      </button>
      <span
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white"
        style={{ background: gradienteJogo(jogo) }}
      >
        <IconeJogo jogo={jogo} tamanho={18} />
      </span>
      <h2 className="font-titulo text-xl font-bold">{titulo}</h2>
      <dl className="relative ml-auto flex gap-2">
        {placar.map(([rotulo, valor]) => (
          <div
            key={rotulo}
            className="min-w-16 rounded-xl border border-linha bg-papel px-3 py-1 text-center"
          >
            <dt className="text-[0.65rem] font-bold tracking-wider text-tinta-suave uppercase">
              {rotulo}
            </dt>
            <dd className="font-titulo text-lg leading-tight font-extrabold tabular-nums">
              {valor}
            </dd>
          </div>
        ))}
        {extra}
      </dl>
    </div>
  );
}

/** Contagem 3-2-1 antes de jogos com tempo (antecipação). */
export function Contagem({ aoTerminar }: { aoTerminar: () => void }) {
  const [n, setN] = useState(3);
  useEffect(() => {
    if (n === 0) {
      aoTerminar();
      return;
    }
    const t = setTimeout(() => setN((x) => x - 1), 650);
    return () => clearTimeout(t);
  }, [n, aoTerminar]);
  return (
    <div className="flex min-h-64 items-center justify-center" role="status" aria-live="assertive">
      <span key={n} className="anim-estourar texto-gradiente font-titulo text-8xl font-extrabold">
        {n || "Já!"}
      </span>
    </div>
  );
}

const CORES_CONFETE = ["#5b3df5", "#8a3ffc", "#e8590c", "#0b9b6a", "#0e8fb8", "#d6336c", "#f59f00"];

function Confete() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 h-0 overflow-visible"
    >
      {Array.from({ length: 42 }, (_, i) => (
        <span
          key={i}
          className="confete"
          style={
            {
              left: `${(i * 37) % 100}%`,
              background: CORES_CONFETE[i % CORES_CONFETE.length],
              animationDelay: `${(i % 7) * 60}ms`,
              "--dx": `${((i * 53) % 160) - 80}px`,
              "--giro": `${360 + ((i * 97) % 540)}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}

/** 0 a 3 estrelas pelo aproveitamento. */
export function estrelas(acertos: number, total: number) {
  const pct = total ? acertos / total : 0;
  return pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.4 ? 1 : 0;
}

export function TelaResultado({
  jogo,
  titulo,
  resultado,
  recordeAnterior,
  aoRepetir,
  aoSair,
  children,
}: {
  jogo: Jogo;
  titulo: string;
  resultado: ResultadoJogo;
  recordeAnterior: number;
  aoRepetir: () => void;
  aoSair: () => void;
  children?: ReactNode; // revisão dos erros
}) {
  const recorde = resultado.pontos > recordeAnterior && resultado.pontos > 0;
  const pct = resultado.total ? Math.round((resultado.acertos / resultado.total) * 100) : 0;
  const pontos = useContagem(resultado.pontos, 1100);
  const nEstrelas = estrelas(resultado.acertos, resultado.total);
  const mensagem = ["Continue praticando!", "Bom começo!", "Muito bem!", "Perfeito!"][nEstrelas];
  const referencia = Math.max(recordeAnterior, resultado.pontos, 1);

  return (
    <section
      className="cartao surgir relative space-y-5 overflow-hidden p-0 text-center sm:p-0"
      aria-labelledby="titulo-resultado"
    >
      {recorde && <Confete />}
      <div className="px-6 pt-7 pb-2 text-white" style={{ background: gradienteJogo(jogo) }}>
        <p className="text-xs font-bold tracking-[0.14em] uppercase opacity-90">{titulo}</p>
        <div className="mt-3 flex justify-center gap-2" aria-label={`${nEstrelas} de 3 estrelas`}>
          {[1, 2, 3].map((n) => (
            <svg
              key={n}
              width="44"
              height="44"
              viewBox="0 0 24 24"
              aria-hidden="true"
              className={n <= nEstrelas ? "anim-estourar" : "opacity-30"}
              style={{ animationDelay: `${200 + n * 180}ms` }}
            >
              <path
                d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
                fill={n <= nEstrelas ? "#ffd43b" : "#fff"}
              />
            </svg>
          ))}
        </div>
        <h2
          id="titulo-resultado"
          className="mt-2 font-titulo text-6xl font-extrabold tracking-tight tabular-nums"
        >
          {pontos}
          <span className="ml-2 text-xl font-bold opacity-90">pontos</span>
        </h2>
        <p role="status" className="mt-1 mb-4 font-bold">
          {recorde ? "🏆 Novo recorde!" : mensagem}
        </p>
      </div>

      <div className="space-y-5 px-5 pb-6 sm:px-7">
        {recordeAnterior > 0 && (
          <div className="mx-auto max-w-md space-y-1.5 text-left text-sm">
            {[
              ["Esta partida", resultado.pontos],
              ["Seu recorde anterior", recordeAnterior],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="flex items-center gap-3">
                <span className="w-40 shrink-0 text-tinta-suave">{rotulo}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-linha">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${(Number(valor) / referencia) * 100}%`,
                      background: gradienteJogo(jogo),
                    }}
                  />
                </span>
                <span className="w-12 text-right font-bold tabular-nums">{valor}</span>
              </div>
            ))}
          </div>
        )}
        <dl className="mx-auto grid max-w-md grid-cols-3 gap-2">
          {[
            ["Acertos", `${resultado.acertos}/${resultado.total}`],
            ["Aproveitamento", `${pct}%`],
            [
              resultado.maiorCombo ? "Maior combo" : "Tempo",
              resultado.maiorCombo ? `×${resultado.maiorCombo}` : formatarTempo(resultado.segundos),
            ],
          ].map(([r, v]) => (
            <div key={r} className="rounded-2xl border border-linha bg-papel p-3">
              <dt className="text-xs text-tinta-suave">{r}</dt>
              <dd className="font-titulo text-xl font-bold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            className="btn-primario px-6"
            onClick={aoRepetir}
            style={{ background: gradienteJogo(jogo), color: "#fff" }}
            autoFocus
          >
            Jogar de novo
          </button>
          <button type="button" className="btn-secundario" onClick={aoSair}>
            Escolher outro jogo
          </button>
        </div>
        {children && <div className="text-left">{children}</div>}
      </div>
    </section>
  );
}
