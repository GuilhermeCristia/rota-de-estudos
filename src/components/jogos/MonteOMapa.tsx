"use client";

import { useState, type DragEvent } from "react";
import type { Montagem } from "@/lib/jogos";
import {
  BarraJogo,
  formatarTempo,
  gradienteJogo,
  TelaResultado,
  useCronometro,
  type ResultadoJogo,
} from "./comum";

const CORES = ["#5b3df5", "#0e7490", "#0b7a53", "#b45309"];

/**
 * Coloque cada subtópico no ramo certo do mapa. Funciona arrastando ou tocando
 * no item e depois no ramo (teclado e celular). Pontos: 50 por acerto + bônus de tempo.
 */
export function MonteOMapa({
  montagem,
  recorde,
  aoTerminar,
  aoRepetir,
  aoSair,
}: {
  montagem: Montagem;
  recorde: number;
  aoTerminar: (r: ResultadoJogo) => void;
  aoRepetir: () => void;
  aoSair: () => void;
}) {
  const { ramos, itens } = montagem;
  const [lugar, setLugar] = useState<(number | null)[]>(() => itens.map(() => null));
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [sobre, setSobre] = useState<number | "solto" | null>(null); // zona sob o item arrastado
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const segundos = useCronometro(!resultado);
  const verificado = resultado !== null;
  const escolhendo = selecionado !== null || arrastando; // ramos acendem para receber

  function colocar(item: number, ramo: number | null) {
    if (verificado) return;
    setLugar((l) => l.map((x, i) => (i === item ? ramo : x)));
    setSelecionado(null);
  }

  function soltar(e: DragEvent, ramo: number | null) {
    e.preventDefault();
    setSobre(null);
    setArrastando(false);
    const item = Number(e.dataTransfer.getData("text/plain"));
    if (!Number.isNaN(item)) colocar(item, ramo);
  }

  function verificar() {
    const acertos = itens.filter((it, i) => lugar[i] === it.ramo).length;
    const r: ResultadoJogo = {
      pontos: acertos * 50 + (acertos === itens.length ? Math.max(0, 120 - segundos) * 2 : 0),
      acertos,
      total: itens.length,
      segundos,
    };
    setResultado(r);
    aoTerminar(r);
  }

  const zona = (alvo: number | "solto") => ({
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      if (sobre !== alvo) setSobre(alvo);
    },
    onDragLeave: () => setSobre((s) => (s === alvo ? null : s)),
    onDrop: (e: DragEvent) => soltar(e, alvo === "solto" ? null : alvo),
  });

  const chip = (i: number) => {
    const certo = verificado && lugar[i] === itens[i].ramo;
    const errado = verificado && lugar[i] !== itens[i].ramo;
    return (
      <button
        key={`${i}-${lugar[i]}`} // remonta ao mudar de lugar: anima o encaixe
        type="button"
        draggable={!verificado}
        onDragStart={(e) => {
          e.dataTransfer.setData("text/plain", String(i));
          setArrastando(true);
        }}
        onDragEnd={() => {
          setArrastando(false);
          setSobre(null);
        }}
        aria-pressed={selecionado === i}
        onClick={() =>
          lugar[i] !== null && !verificado
            ? colocar(i, null)
            : setSelecionado(selecionado === i ? null : i)
        }
        className={`${lugar[i] !== null ? "anim-estourar" : ""} inline-flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold shadow-sm transition ${
          certo
            ? "border-verde bg-verde-claro"
            : errado
              ? "border-vermelho bg-vermelho-claro"
              : selecionado === i
                ? "border-destaque bg-destaque-claro shadow-[0_0_0_4px_color-mix(in_oklab,var(--destaque)_25%,transparent)]"
                : "border-linha bg-superficie hover:border-destaque/60"
        } ${verificado ? "cursor-default" : "cursor-grab active:cursor-grabbing"}`}
      >
        {!verificado && (
          <svg
            width="10"
            height="14"
            viewBox="0 0 10 14"
            aria-hidden="true"
            className="shrink-0 text-tinta-suave"
          >
            {[2, 7, 12].flatMap((y) =>
              [2, 8].map((x) => (
                <circle key={`${x}${y}`} cx={x} cy={y} r="1.4" fill="currentColor" />
              )),
            )}
          </svg>
        )}
        {certo && (
          <span aria-hidden="true" className="font-extrabold text-verde">
            ✓
          </span>
        )}
        {errado && (
          <span aria-hidden="true" className="font-extrabold text-vermelho">
            ✗
          </span>
        )}
        <span>
          {itens[i].texto}
          {errado && (
            <span className="block text-xs font-normal text-vermelho">
              vai em: {ramos[itens[i].ramo]}
            </span>
          )}
          {certo && <span className="sr-only"> (certo)</span>}
        </span>
        {lugar[i] !== null && !verificado && (
          <span className="sr-only"> (toque para devolver)</span>
        )}
      </button>
    );
  };

  const soltos = itens.map((_, i) => i).filter((i) => lugar[i] === null);
  const tabuleiro = (
    <div className="space-y-4">
      {!verificado && (
        <div
          {...zona("solto")}
          className={`flex min-h-20 flex-wrap content-start gap-2 rounded-2xl border-2 border-dashed p-3 transition ${sobre === "solto" ? "border-destaque bg-destaque-claro" : "border-linha bg-papel"}`}
          aria-label="Subtópicos para encaixar"
        >
          {soltos.length ? (
            soltos.map(chip)
          ) : (
            <p className="anim-estourar m-auto text-sm font-semibold text-verde">
              Tudo encaixado! Clique em Verificar.
            </p>
          )}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {ramos.map((ramo, r) => {
          const cor = CORES[r % CORES.length];
          const realce = !verificado && (sobre === r ? "forte" : escolhendo ? "fraco" : null);
          return (
            <div
              key={ramo}
              {...zona(r)}
              className={`space-y-2 rounded-2xl border-2 p-3 transition ${realce === "fraco" ? "border-dashed" : ""}`}
              style={{
                borderColor: cor,
                background:
                  realce === "forte"
                    ? `color-mix(in oklab, ${cor} 18%, var(--superficie))`
                    : `color-mix(in oklab, ${cor} 6%, var(--superficie))`,
                boxShadow:
                  realce === "forte"
                    ? `0 0 0 4px color-mix(in oklab, ${cor} 30%, transparent)`
                    : undefined,
              }}
            >
              <button
                type="button"
                disabled={selecionado === null || verificado}
                onClick={() => selecionado !== null && colocar(selecionado, r)}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left font-titulo font-bold text-white disabled:cursor-default"
                style={{ background: cor }}
              >
                {ramo}
                {selecionado !== null && !verificado && (
                  <span className="text-xs font-normal opacity-90">colocar aqui ↵</span>
                )}
              </button>
              <div className="flex min-h-12 flex-wrap content-start gap-2">
                {itens
                  .map((_, i) => i)
                  .filter((i) => lugar[i] === r)
                  .map(chip)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  if (resultado) {
    return (
      <TelaResultado
        jogo="montar"
        titulo="Monte o mapa"
        resultado={resultado}
        recordeAnterior={recorde}
        aoRepetir={aoRepetir}
        aoSair={aoSair}
      >
        <h3 className="mb-2 font-bold">Correção</h3>
        {tabuleiro}
      </TelaResultado>
    );
  }

  return (
    <section className="cartao space-y-5" aria-label="Monte o mapa">
      <BarraJogo
        jogo="montar"
        titulo="Monte o mapa"
        placar={[
          ["Encaixados", `${itens.length - soltos.length}/${itens.length}`],
          ["Tempo", formatarTempo(segundos)],
        ]}
        aoSair={aoSair}
      />
      <p className="text-sm text-tinta-suave">
        <strong className="text-tinta">{montagem.titulo}:</strong> arraste cada subtópico para o
        ramo certo, ou toque nele e depois no ramo. Toque num item já encaixado para devolvê-lo.
      </p>
      {tabuleiro}
      <button
        type="button"
        className="btn-primario min-h-12 w-full text-lg"
        disabled={soltos.length > 0}
        onClick={verificar}
        style={soltos.length ? undefined : { background: gradienteJogo("montar"), color: "#fff" }}
      >
        {soltos.length ? `Faltam ${soltos.length} para encaixar` : "Verificar"}
      </button>
    </section>
  );
}
