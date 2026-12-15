"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { desenhar, reduzMovimento, tocarSom, type Som } from "@/lib/pixel";
import { CORACAO, CORACAO_VAZIO, type Sprite } from "@/lib/sprites";

/* ---------- Tela: canvas em resolução baixa, ampliado em múltiplos inteiros de pixel físico ---------- */

export function TelaPixel({
  largura,
  altura,
  quadro,
  aoTocar,
  rotulo,
  fracaoAltura = 0.5,
  fracaoLateral = 0.8,
}: {
  largura: number;
  altura: number;
  quadro: (ctx: CanvasRenderingContext2D, dt: number, t: number) => void;
  aoTocar?: (x: number, y: number) => void;
  rotulo: string;
  fracaoAltura?: number; // quanto da altura da janela a tela pode ocupar, empilhada com o painel
  fracaoLateral?: number; // idem, com o painel ao lado (mesma regra de .palco-pixel): sobra altura
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [css, setCss] = useState<number | null>(null);
  const desenho = useRef(quadro);
  useLayoutEffect(() => {
    desenho.current = quadro;
  });

  useEffect(() => {
    const medir = () => {
      if (!caixa.current) return;
      const dpr = window.devicePixelRatio || 1;
      const lateral = window.matchMedia(
        "(min-width: 900px), (orientation: landscape) and (max-height: 560px)",
      ).matches;
      const fracao = lateral ? fracaoLateral : fracaoAltura;
      const maximo = Math.min(
        caixa.current.clientWidth,
        (window.innerHeight * fracao * largura) / altura,
      );
      setCss((Math.max(1, Math.floor((maximo * dpr) / largura)) / dpr) * largura);
    };
    medir();
    const obs = new ResizeObserver(medir);
    if (caixa.current) obs.observe(caixa.current);
    window.addEventListener("resize", medir);
    return () => {
      obs.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [largura, altura, fracaoAltura, fracaoLateral]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    let id = 0;
    let antes = performance.now();
    const passo = (agora: number) => {
      // dt limitado: com a aba em segundo plano o jogo fica parado em vez de pular para a frente
      const dt = Math.min(0.05, (agora - antes) / 1000);
      antes = agora;
      desenho.current(ctx, dt, agora / 1000);
      id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div ref={caixa} className="flex w-full justify-center">
      <canvas
        ref={canvas}
        width={largura}
        height={altura}
        role="img"
        aria-label={rotulo}
        className={`tela-pixel ${aoTocar ? "cursor-pointer" : ""}`}
        style={{ width: css ?? "100%", height: css ? (css * altura) / largura : undefined }}
        onPointerDown={(e) => {
          if (!aoTocar) return;
          const r = e.currentTarget.getBoundingClientRect();
          aoTocar(
            ((e.clientX - r.left) / r.width) * largura,
            ((e.clientY - r.top) / r.height) * altura,
          );
        }}
      />
    </div>
  );
}

/** Sprite solto na interface (hub, placar, canteiros da horta). */
export function SpritePixel({
  sprite,
  tamanho = 32,
  inverter = false,
  className = "",
}: {
  sprite: Sprite;
  tamanho?: number;
  inverter?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const larguraSprite = Math.max(...sprite.map((l) => l.length));
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, larguraSprite, sprite.length);
    desenhar(ctx, sprite, 0, 0, { inverter });
  }, [sprite, inverter, larguraSprite]);
  return (
    <canvas
      ref={ref}
      width={larguraSprite}
      height={sprite.length}
      aria-hidden="true"
      className={`sprite-pixel ${className}`}
      style={{ width: tamanho, height: (tamanho * sprite.length) / larguraSprite }}
    />
  );
}

/* ---------- Som (preferência guardada no navegador) ---------- */

const CHAVE_SOM = "plano-estudos:som-jogos";

export function useSom() {
  const [ligado, setLigado] = useState(false);
  useEffect(() => {
    try {
      setLigado(localStorage.getItem(CHAVE_SOM) === "1");
    } catch {
      /* armazenamento indisponível */
    }
  }, []);
  const ref = useRef(ligado);
  ref.current = ligado;
  const tocar = useCallback((som: Som) => {
    if (ref.current) tocarSom(som);
  }, []);
  const alternar = useCallback(() => {
    const novo = !ref.current;
    setLigado(novo);
    if (novo) tocarSom("item");
    try {
      localStorage.setItem(CHAVE_SOM, novo ? "1" : "0");
    } catch {
      /* armazenamento indisponível */
    }
  }, []);
  return { ligado, alternar, tocar };
}

/* ---------- Placar ---------- */

export function Coracoes({
  vidas,
  maximo,
  sprite,
  rotulo = "vidas",
}: {
  vidas: number;
  maximo: number;
  sprite?: Sprite;
  rotulo?: string;
}) {
  return (
    <span
      className="flex items-center gap-0.5"
      role="img"
      aria-label={`${vidas} de ${maximo} ${rotulo}`}
    >
      {Array.from({ length: maximo }, (_, i) =>
        sprite ? (
          <SpritePixel
            key={i}
            sprite={sprite}
            tamanho={28}
            className={i < vidas ? "" : "opacity-25"}
          />
        ) : (
          <SpritePixel key={i} sprite={i < vidas ? CORACAO : CORACAO_VAZIO} tamanho={20} />
        ),
      )}
    </span>
  );
}

export function PlacarPixel({
  aoSair,
  som,
  esquerda,
  itens,
  aoPausar,
  pausado,
}: {
  aoSair: () => void;
  som: { ligado: boolean; alternar: () => void };
  esquerda?: ReactNode;
  itens: [string, ReactNode][];
  aoPausar?: () => void;
  pausado?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <button type="button" className="btn-pixel min-h-10 px-3 text-sm" onClick={aoSair}>
        ← Sair
      </button>
      {esquerda}
      <dl className="ml-auto flex items-center gap-3">
        {itens.map(([rotulo, valor]) => (
          <div key={rotulo} className="text-right leading-none">
            <dt className="text-[0.65rem] font-bold tracking-wider text-[var(--px-suave)] uppercase">
              {rotulo}
            </dt>
            <dd className="mt-1 font-titulo text-xl font-bold text-[var(--px-ouro)] tabular-nums">
              {valor}
            </dd>
          </div>
        ))}
      </dl>
      {aoPausar && (
        <button
          type="button"
          className="btn-pixel min-h-10 min-w-10 px-2 text-sm"
          onClick={aoPausar}
          aria-pressed={pausado}
        >
          {pausado ? "Seguir" : "Pausa"}
        </button>
      )}
      <button
        type="button"
        className="btn-pixel min-h-10 min-w-10 px-2 text-sm"
        onClick={som.alternar}
        aria-pressed={som.ligado}
      >
        {som.ligado ? "Som: sim" : "Som: não"}
      </button>
    </div>
  );
}

/* ---------- Tela de início ---------- */

export function InicioPixel({
  titulo,
  sprite,
  subtitulo,
  regras,
  controles,
  comCalma,
  aoComecar,
  aoSair,
}: {
  titulo: string;
  sprite: Sprite;
  subtitulo: string;
  regras: [string, string][];
  controles: { toque: string; teclado: string };
  comCalma?: boolean; // jogo em tempo real: oferece o modo sem pressa
  aoComecar: (calmo: boolean) => void;
  aoSair: () => void;
}) {
  const [calmo, setCalmo] = useState(false);
  const [sugerido, setSugerido] = useState(false);
  useEffect(() => {
    if (comCalma && reduzMovimento()) {
      // só uma sugestão: a pessoa pode preferir o desafio com tempo mesmo assim
      setCalmo(true);
      setSugerido(true);
    }
  }, [comCalma]);
  return (
    <div className="mx-auto max-w-5xl">
      <section className="painel-pixel space-y-5 p-4 sm:p-6">
        <button type="button" className="btn-pixel min-h-10 px-3 text-sm" onClick={aoSair}>
          ← Sair
        </button>
        <div className="flex flex-col items-center text-center">
          <SpritePixel sprite={sprite} tamanho={80} />
          <h2 className="fonte-pixel mt-3 text-3xl font-bold sm:text-4xl">{titulo}</h2>
          <p className="mt-1 text-[var(--px-suave)]">{subtitulo}</p>
        </div>
        <ul className="mx-auto grid max-w-2xl gap-2 text-sm sm:grid-cols-3">
          {regras.map(([t, d]) => (
            <li key={t} className="border-2 border-[var(--px-borda)] p-3">
              <p className="font-titulo text-base font-bold text-[var(--px-ouro)]">{t}</p>
              <p className="mt-1 text-[var(--px-suave)]">{d}</p>
            </li>
          ))}
        </ul>
        <p className="so-mouse text-center text-sm text-[var(--px-suave)]">{controles.teclado}</p>
        <p className="so-toque text-center text-sm text-[var(--px-suave)]">{controles.toque}</p>
        {comCalma && (
          <label className="mx-auto flex max-w-md cursor-pointer items-start gap-3 border-2 border-[var(--px-borda)] p-3 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 shrink-0"
              checked={calmo}
              onChange={(e) => setCalmo(e.target.checked)}
            />
            <span>
              <span className="font-bold">Sem pressa:</span> nada anda enquanto você pensa.
              {sugerido &&
                " Já vem marcado porque seu aparelho pede menos movimento; desmarque para jogar contra o tempo."}
            </span>
          </label>
        )}
        <div className="flex justify-center">
          <button
            type="button"
            className="btn-pixel ouro min-w-48 font-titulo text-xl font-bold"
            autoFocus
            onClick={() => aoComecar(calmo)}
          >
            Começar
          </button>
        </div>
      </section>
    </div>
  );
}

/** Lista "Revise o que errou" da tela de resultado. */
export function RevisaoErros({
  itens,
}: {
  itens: { texto: string; resposta: string; explicacao?: string }[];
}) {
  if (!itens.length) return null;
  return (
    <>
      <h3 className="font-bold">Revise o que errou</h3>
      <ul className="mt-2 space-y-2">
        {itens.map((e, i) => (
          <li key={i} className="rounded-xl border-l-4 border-vermelho bg-papel p-3 text-sm">
            <p className="whitespace-pre-line">{e.texto}</p>
            <p className="mt-1 font-semibold text-verde">Resposta: {e.resposta}</p>
            {e.explicacao && <p className="mt-1 text-tinta-suave">{e.explicacao}</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
