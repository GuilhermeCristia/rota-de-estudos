"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { embaralhar } from "@/lib/sorteio";
import type { Afirmacao } from "@/lib/jogos";
import {
  BarraJogo,
  Contagem,
  gradienteJogo,
  IconeJogo,
  TelaResultado,
  useContagem,
  usePontosFlutuantes,
  type ResultadoJogo,
} from "./comum";

const DURACAO = 60;

/** Multiplicador sobe a cada 3 acertos seguidos (até ×4); errar zera a sequência. */
const multiplicador = (combo: number) => Math.min(4, 1 + Math.floor(combo / 3));

function Relogio({ restante }: { restante: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const urgente = restante <= 10;
  return (
    <div
      className={`relative h-14 w-14 shrink-0 ${urgente ? "anim-pulsar" : ""}`}
      role="timer"
      aria-label={`${restante} segundos restantes`}
    >
      <svg viewBox="0 0 50 50" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="25" cy="25" r={r} fill="none" stroke="var(--linha)" strokeWidth="5" />
        <circle
          cx="25"
          cy="25"
          r={r}
          fill="none"
          stroke={urgente ? "var(--vermelho)" : "var(--ambar)"}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={`${(restante / DURACAO) * c} ${c}`}
          className="transition-[stroke-dasharray] duration-1000 ease-linear"
        />
      </svg>
      <span
        className={`absolute inset-0 flex items-center justify-center font-titulo text-lg font-extrabold tabular-nums ${urgente ? "text-vermelho" : ""}`}
      >
        {restante}
      </span>
    </div>
  );
}

function MedidorCombo({ combo }: { combo: number }) {
  const mult = multiplicador(combo);
  const noNivel = mult === 4 ? 3 : combo % 3; // acertos rumo ao próximo multiplicador
  return (
    <div
      className="flex items-center gap-2"
      aria-label={`Multiplicador ×${mult}, ${combo} acertos seguidos`}
    >
      <span
        key={mult}
        className={`anim-estourar inline-flex h-10 min-w-12 items-center justify-center gap-0.5 rounded-xl px-2 font-titulo text-lg font-extrabold ${
          mult > 1 ? "text-white" : "border border-linha bg-papel"
        }`}
        style={mult > 1 ? { background: gradienteJogo("relampago") } : undefined}
      >
        {mult > 1 && (
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
            <path d="M12 2c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z" />
          </svg>
        )}
        ×{mult}
      </span>
      <span className="flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`h-2.5 w-5 rounded-full transition ${i < noNivel ? "" : "bg-linha"}`}
            style={i < noNivel ? { background: gradienteJogo("relampago") } : undefined}
          />
        ))}
      </span>
    </div>
  );
}

export function Relampago({
  afirmacoes: todas,
  semente,
  recorde,
  aoTerminar,
  aoRepetir,
  aoSair,
}: {
  afirmacoes: Afirmacao[];
  semente: number;
  recorde: number;
  aoTerminar: (r: ResultadoJogo) => void;
  aoRepetir: () => void;
  aoSair: () => void;
}) {
  const fila = useMemo(() => embaralhar(todas, semente), [todas, semente]);
  const [fase, setFase] = useState<"inicio" | "contagem" | "jogo">("inicio");
  const [restante, setRestante] = useState(DURACAO);
  const [indice, setIndice] = useState(0);
  const [pontos, setPontos] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maiorCombo, setMaiorCombo] = useState(0);
  const [respostas, setRespostas] = useState<{ item: Afirmacao; acertou: boolean }[]>([]);
  const [lampejo, setLampejo] = useState<"certo" | "errado" | null>(null);
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const pontosVisiveis = useContagem(pontos, 350);
  const { lancar, camada } = usePontosFlutuantes();
  const comecar = useCallback(() => setFase("jogo"), []);
  const jogando = fase === "jogo" && !resultado;

  const terminar = useCallback(
    (lista: typeof respostas, pts: number, maior: number, tempo: number) => {
      const r: ResultadoJogo = {
        pontos: pts,
        acertos: lista.filter((x) => x.acertou).length,
        total: lista.length,
        segundos: tempo,
        maiorCombo: maior,
      };
      setResultado(r);
      if (lista.length) aoTerminar(r);
    },
    [aoTerminar],
  );

  useEffect(() => {
    if (!jogando) return;
    if (restante <= 0) {
      terminar(respostas, pontos, maiorCombo, DURACAO);
      return;
    }
    const t = setTimeout(() => setRestante((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [jogando, restante, respostas, pontos, maiorCombo, terminar]);

  const responder = useCallback(
    (disseCerto: boolean) => {
      if (!jogando) return;
      const item = fila[indice];
      const acertou = item.verdadeira === disseCerto;
      const ganho = acertou ? 10 * multiplicador(combo) : 0;
      const novoCombo = acertou ? combo + 1 : 0;
      const novosPontos = pontos + ganho;
      const novoMaior = Math.max(maiorCombo, novoCombo);
      const lista = [...respostas, { item, acertou }];
      setCombo(novoCombo);
      setPontos(novosPontos);
      setMaiorCombo(novoMaior);
      setRespostas(lista);
      setLampejo(acertou ? "certo" : "errado");
      if (acertou) lancar(`+${ganho}`, "var(--ambar)");
      setTimeout(() => setLampejo(null), 380);
      if (indice + 1 >= fila.length) terminar(lista, novosPontos, novoMaior, DURACAO - restante);
      else setIndice(indice + 1);
    },
    [jogando, fila, indice, combo, pontos, maiorCombo, respostas, restante, terminar, lancar],
  );

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "c") responder(true);
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "e") responder(false);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [responder]);

  if (resultado) {
    const erros = respostas.filter((r) => !r.acertou);
    return (
      <TelaResultado
        jogo="relampago"
        titulo="Certo ou Errado relâmpago"
        resultado={resultado}
        recordeAnterior={recorde}
        aoRepetir={aoRepetir}
        aoSair={aoSair}
      >
        {erros.length > 0 && (
          <>
            <h3 className="font-bold">Revise o que errou</h3>
            <ul className="mt-2 space-y-2">
              {erros.map(({ item }, i) => (
                <li key={i} className="rounded-xl border-l-4 border-vermelho bg-papel p-3 text-sm">
                  <p>{item.texto}</p>
                  <p className="mt-1 font-semibold text-verde">
                    Resposta: {item.verdadeira ? "Certo" : "Errado"}
                  </p>
                  {item.explicacao && <p className="mt-1 text-tinta-suave">{item.explicacao}</p>}
                </li>
              ))}
            </ul>
          </>
        )}
      </TelaResultado>
    );
  }

  if (fase !== "jogo") {
    return (
      <section className="cartao overflow-hidden p-0 sm:p-0">
        <div
          className="relative px-6 py-8 text-center text-white"
          style={{ background: gradienteJogo("relampago") }}
        >
          <button
            type="button"
            className="absolute top-4 left-4 rounded-xl bg-white/15 px-3 py-1.5 text-sm font-semibold hover:bg-white/25"
            onClick={aoSair}
          >
            ← Sair
          </button>
          <span className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15">
            <IconeJogo jogo="relampago" tamanho={34} />
          </span>
          <h2 className="mt-3 font-titulo text-3xl font-extrabold">Certo ou Errado relâmpago</h2>
          <p className="mt-1 opacity-90">{fila.length} afirmações · 60 segundos</p>
        </div>
        {fase === "contagem" ? (
          <Contagem aoTerminar={comecar} />
        ) : (
          <div className="space-y-4 p-6 text-center">
            <ul className="mx-auto grid max-w-lg gap-2 text-left text-sm sm:grid-cols-3">
              {[
                ["Julgue rápido", "Certo ou errado, segundo o material."],
                ["Faça combos", "3 acertos seguidos sobem o multiplicador, até ×4."],
                ["Cuidado", "Um erro zera a sequência."],
              ].map(([t, d]) => (
                <li key={t} className="rounded-2xl border border-linha bg-papel p-3">
                  <p className="font-bold">{t}</p>
                  <p className="text-tinta-suave">{d}</p>
                </li>
              ))}
            </ul>
            <p className="text-sm text-tinta-suave">
              Teclado: <kbd>←</kbd> ou <kbd>C</kbd> = Certo · <kbd>→</kbd> ou <kbd>E</kbd> = Errado
            </p>
            <button
              type="button"
              className="btn-primario px-10 text-lg"
              style={{ background: gradienteJogo("relampago"), color: "#fff" }}
              onClick={() => setFase("contagem")}
              autoFocus
            >
              Começar
            </button>
          </div>
        )}
      </section>
    );
  }

  const item = fila[indice];
  return (
    <section
      className="cartao space-y-5 transition-shadow"
      aria-label="Certo ou Errado relâmpago"
      style={
        combo >= 3
          ? {
              boxShadow: `0 0 0 3px color-mix(in oklab, var(--ambar) 45%, transparent), var(--sombra)`,
            }
          : undefined
      }
    >
      <BarraJogo
        jogo="relampago"
        titulo="Certo ou Errado"
        placar={[["Pontos", pontosVisiveis]]}
        extra={camada}
        aoSair={aoSair}
      />
      <div className="flex items-center justify-between gap-3">
        <Relogio restante={restante} />
        <MedidorCombo combo={combo} />
      </div>
      {/* a moldura fica (treme e muda de cor com a resposta); só o texto entra deslizando */}
      <div
        className={`flex min-h-44 items-center justify-center overflow-hidden rounded-3xl border-2 p-6 text-center transition-colors ${
          lampejo === "certo"
            ? "border-verde bg-verde-claro"
            : lampejo === "errado"
              ? "anim-tremer border-vermelho bg-vermelho-claro"
              : "border-linha bg-papel"
        }`}
      >
        <p
          key={indice}
          aria-live="polite"
          className="anim-entrar text-lg leading-relaxed font-semibold sm:text-xl"
        >
          {item.texto}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          className="btn-primario min-h-16 text-lg"
          onClick={() => responder(true)}
          style={{ background: "var(--verde)" }}
        >
          <kbd className="rounded bg-black/15 px-1.5 text-xs">←</kbd> Certo
        </button>
        <button
          type="button"
          className="btn-primario min-h-16 text-lg"
          onClick={() => responder(false)}
          style={{ background: "var(--vermelho)" }}
        >
          Errado <kbd className="rounded bg-black/15 px-1.5 text-xs">→</kbd>
        </button>
      </div>
      <p className="text-center text-sm text-tinta-suave" aria-live="polite">
        {combo >= 3 ? `🔥 ${combo} acertos seguidos!` : `Afirmação ${indice + 1} de ${fila.length}`}
      </p>
    </section>
  );
}
