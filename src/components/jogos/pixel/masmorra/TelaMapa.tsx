"use client";

import type { ReactNode } from "react";
import { TelaPixel } from "../comum";
import { CASA, LADO } from "./cena";

const DPAD: [string, string, number, number, string][] = [
  ["↑", "Andar para cima", 0, -1, "col-start-2 row-start-1"],
  ["←", "Andar para a esquerda", -1, 0, "col-start-1 row-start-2"],
  ["→", "Andar para a direita", 1, 0, "col-start-3 row-start-2"],
  ["↓", "Andar para baixo", 0, 1, "col-start-2 row-start-3"],
];

/** Exploração do andar: canvas (toque para ir até a casa), mensagem, direcional e "Ir até o alvo". */
export function TelaMapa({
  placar,
  mensagem,
  quadro,
  mover,
  irAte,
  irAteOAlvo,
}: {
  placar: ReactNode;
  mensagem: string;
  quadro: (ctx: CanvasRenderingContext2D, dt: number, t: number) => void;
  mover: (dx: number, dy: number) => void;
  irAte: (x: number, y: number) => void;
  irAteOAlvo: () => void;
}) {
  return (
    <section className="painel-pixel space-y-3 p-3 sm:p-4" aria-label="Masmorra do Saber">
      {placar}
      <div className="palco-pixel">
        <TelaPixel
          largura={LADO}
          altura={LADO}
          quadro={quadro}
          fracaoAltura={0.58}
          rotulo="Mapa da masmorra. Use o direcional ou o botão de ir até o alvo."
          aoTocar={(x, y) => irAte(Math.floor(x / CASA), Math.floor(y / CASA))}
        />
        <div className="space-y-3">
          <p
            role="status"
            className="min-h-12 border-2 border-[var(--px-borda)] p-2 text-sm font-semibold sm:text-base xl:p-4 xl:text-xl"
          >
            {mensagem}
          </p>
          <div className="flex items-center justify-between gap-3">
            <div className="so-toque grid-cols-3 grid-rows-3 gap-1">
              {DPAD.map(([seta, rotulo, dx, dy, lugar]) => (
                <button
                  key={seta}
                  type="button"
                  aria-label={rotulo}
                  className={`btn-pixel h-12 w-12 p-0 text-xl ${lugar}`}
                  onClick={() => mover(dx, dy)}
                >
                  {seta}
                </button>
              ))}
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <button type="button" className="btn-pixel ouro w-full" onClick={irAteOAlvo}>
                Ir até o alvo
              </button>
              <p className="so-mouse text-sm text-[var(--px-suave)]">
                Setas ou WASD para andar, ou clique em uma casa.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
