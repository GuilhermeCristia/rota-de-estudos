"use client";

import { useState, type DragEvent } from "react";
import type { Montagem } from "@/lib/jogos";
import { BarraJogo, formatarTempo, TelaResultado, useCronometro, type ResultadoJogo } from "./comum";

const CORES = ["#5b3df5", "#0e7fa6", "#0b7a53", "#b45309"];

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
  const [resultado, setResultado] = useState<ResultadoJogo | null>(null);
  const segundos = useCronometro(!resultado);
  const verificado = resultado !== null;

  function colocar(item: number, ramo: number | null) {
    if (verificado) return;
    setLugar((l) => l.map((x, i) => (i === item ? ramo : x)));
    setSelecionado(null);
  }

  function soltar(e: DragEvent, ramo: number | null) {
    e.preventDefault();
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

  const chip = (i: number) => {
    const certo = verificado && lugar[i] === itens[i].ramo;
    const errado = verificado && lugar[i] !== itens[i].ramo;
    return (
      <button
        key={i}
        type="button"
        draggable={!verificado}
        onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
        aria-pressed={selecionado === i}
        onClick={() => (lugar[i] !== null && !verificado ? colocar(i, null) : setSelecionado(selecionado === i ? null : i))}
        className={`rounded-xl border-2 px-3 py-2 text-left text-sm font-semibold transition ${
          certo
            ? "border-verde bg-verde-claro"
            : errado
              ? "border-vermelho bg-vermelho-claro"
              : selecionado === i
                ? "border-destaque bg-destaque-claro"
                : "border-linha bg-superficie hover:border-destaque/60"
        } ${verificado ? "cursor-default" : "cursor-grab"}`}
      >
        {itens[i].texto}
        {errado && <span className="block text-xs font-normal text-vermelho">→ {ramos[itens[i].ramo]}</span>}
        {lugar[i] !== null && !verificado && <span className="sr-only"> (toque para devolver)</span>}
      </button>
    );
  };

  const soltos = itens.map((_, i) => i).filter((i) => lugar[i] === null);
  const tabuleiro = (
    <div className="space-y-4">
      {!verificado && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => soltar(e, null)}
          className="flex min-h-16 flex-wrap gap-2 rounded-2xl border-2 border-dashed border-linha p-3"
          aria-label="Subtópicos para encaixar"
        >
          {soltos.length ? soltos.map(chip) : <p className="m-auto text-sm text-tinta-suave">Todos encaixados. Clique em Verificar.</p>}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {ramos.map((ramo, r) => (
          <div
            key={ramo}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => soltar(e, r)}
            className="space-y-2 rounded-2xl border-2 p-3"
            style={{ borderColor: CORES[r % CORES.length] }}
          >
            <button
              type="button"
              disabled={selecionado === null || verificado}
              onClick={() => selecionado !== null && colocar(selecionado, r)}
              className="w-full rounded-xl px-3 py-2 text-left font-titulo font-bold text-white disabled:cursor-default"
              style={{ background: CORES[r % CORES.length] }}
            >
              {ramo}
              {selecionado !== null && !verificado && <span className="ml-2 text-xs font-normal opacity-90">← colocar aqui</span>}
            </button>
            <div className="flex min-h-10 flex-wrap gap-2">{itens.map((_, i) => i).filter((i) => lugar[i] === r).map(chip)}</div>
          </div>
        ))}
      </div>
    </div>
  );

  if (resultado) {
    return (
      <TelaResultado titulo="Monte o mapa" resultado={resultado} recordeAnterior={recorde} aoRepetir={aoRepetir} aoSair={aoSair}>
        <h3 className="mb-2 font-bold">Correção</h3>
        {tabuleiro}
      </TelaResultado>
    );
  }

  return (
    <section className="cartao space-y-5" aria-label="Monte o mapa">
      <BarraJogo
        titulo="Monte o mapa"
        placar={[
          ["Encaixados", `${itens.length - soltos.length}/${itens.length}`],
          ["Tempo", formatarTempo(segundos)],
        ]}
        aoSair={aoSair}
      />
      <p className="text-sm text-tinta-suave">
        <strong>{montagem.titulo}:</strong> arraste cada subtópico para o ramo certo, ou toque nele e depois no ramo. Toque num item já encaixado para devolvê-lo.
      </p>
      {tabuleiro}
      <button type="button" className="btn-primario w-full" disabled={soltos.length > 0} onClick={verificar}>
        Verificar
      </button>
    </section>
  );
}
