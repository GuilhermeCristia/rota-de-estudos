"use client";

import type { ReactNode } from "react";
import { NOME_INIMIGO } from "@/lib/masmorra";
import { TelaPixel } from "../comum";
import type { Batalha } from "./cena";

/** Batalha: cena no canvas, pergunta, alternativas (1 a 4) e o retorno depois de responder. */
export function TelaBatalha({
  batalha,
  combo,
  placar,
  quadro,
  responder,
  continuar,
}: {
  batalha: Batalha;
  combo: number;
  placar: ReactNode;
  quadro: (ctx: CanvasRenderingContext2D, dt: number, t: number) => void;
  responder: (i: number) => void;
  continuar: () => void;
}) {
  const { pergunta, escolha, inimigo } = batalha;
  const respondeu = escolha !== null;
  const acertou = escolha === pergunta.correta;
  return (
    <section
      className="painel-pixel space-y-3 p-3 sm:p-4"
      aria-label={`Batalha contra ${NOME_INIMIGO[inimigo.tipo]}`}
    >
      {placar}
      <div className="palco-pixel">
        <div className="space-y-2">
          <TelaPixel
            largura={176}
            altura={72}
            quadro={quadro}
            fracaoAltura={0.28}
            rotulo={`Você contra ${NOME_INIMIGO[inimigo.tipo]}, com ${Math.max(0, inimigo.vida)} de ${inimigo.vidaMax} de vida.`}
          />
          <p className="text-center font-titulo text-lg font-bold text-[var(--px-ouro)]">
            {NOME_INIMIGO[inimigo.tipo]}
            {combo >= 2 ? ` · sequência de ${combo}` : ""}
          </p>
        </div>
        <div className="space-y-3">
          <p
            key={pergunta.enunciado}
            className="text-base leading-snug font-semibold whitespace-pre-line sm:text-lg xl:text-xl"
          >
            {pergunta.enunciado}
          </p>
          <div className="grid gap-2">
            {pergunta.alternativas.map((a, i) => {
              const marca = !respondeu
                ? ""
                : i === pergunta.correta
                  ? "certo"
                  : i === escolha
                    ? "errado"
                    : "";
              return (
                <button
                  key={i}
                  type="button"
                  disabled={respondeu}
                  className={`btn-pixel justify-start text-left text-sm font-semibold sm:text-base xl:text-lg ${marca}`}
                  onClick={() => responder(i)}
                >
                  <span className="shrink-0 font-titulo font-bold text-[var(--px-ouro)]">
                    {respondeu && i === pergunta.correta
                      ? "✓"
                      : respondeu && i === escolha
                        ? "✗"
                        : i + 1}
                  </span>
                  <span>{a}</span>
                </button>
              );
            })}
          </div>
          <div aria-live="assertive">
            {respondeu && (
              <div className="space-y-2">
                <p
                  className={`font-bold ${acertou ? "text-[var(--px-verde)]" : "text-[var(--px-vermelho)]"}`}
                >
                  {acertou
                    ? "Golpe certeiro!"
                    : `O monstro atacou! A resposta era: ${pergunta.alternativas[pergunta.correta]}`}
                </p>
                {pergunta.explicacao && (
                  <p className="text-sm text-[var(--px-suave)]">{pergunta.explicacao}</p>
                )}
                <button
                  type="button"
                  className="btn-pixel ouro w-full"
                  autoFocus
                  onClick={continuar}
                >
                  Continuar
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
