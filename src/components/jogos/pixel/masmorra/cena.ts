import type { PerguntaJogo } from "@/lib/jogos";
import {
  geradorAleatorio,
  TAMANHO,
  type Andar,
  type Inimigo,
  type TipoInimigo,
} from "@/lib/masmorra";
import {
  atualizarParticulas,
  contrasteAlto,
  desenhar,
  reduzMovimento,
  type Particula,
} from "@/lib/pixel";
import {
  BAU,
  ESQUELETO,
  GOSMA,
  HEROI_FRENTE,
  HEROI_LADO,
  MORCEGO,
  POCAO,
  PROVA,
  type Sprite,
} from "@/lib/sprites";

/* Desenho da Masmorra no canvas (fora do React): andar, escada, monstros e a cena da batalha. */

export const CASA = 16;
export const LADO = TAMANHO * CASA;
export const PASSO = 0.11; // segundos entre passos

const SPRITES: Record<TipoInimigo, Sprite[]> = {
  gosma: GOSMA,
  morcego: MORCEGO,
  esqueleto: ESQUELETO,
  prova: PROVA,
};

export interface Batalha {
  inimigo: Inimigo;
  pergunta: PerguntaJogo;
  escolha: number | null;
}

/** Estado que muda a cada quadro (fica num ref, fora do React). */
export interface EstadoCena {
  andar: Andar | null;
  fundo: HTMLCanvasElement | null;
  heroi: { x: number; y: number; vx: number; vy: number; inverter: boolean };
  rota: { x: number; y: number }[];
  espera: number;
  rng: () => number;
  fila: PerguntaJogo[];
  proxima: number;
  particulas: Particula[];
  acertos: number;
  total: number;
  maiorCombo: number;
  inicio: number;
  pisca: number;
  investida: number;
  quemInveste: "heroi" | "inimigo";
  vidaVisivel: number;
}

/** Piso e paredes num canvas à parte: só mudam quando troca de andar. */
export function pintarAndar(andar: Andar) {
  const c = document.createElement("canvas");
  c.width = c.height = LADO;
  const ctx = c.getContext("2d")!;
  const alto = contrasteAlto();
  const rng = geradorAleatorio(andar.numero * 31 + andar.inicio.x);
  andar.paredes.forEach((linha, y) =>
    linha.forEach((parede, x) => {
      const px = x * CASA;
      const py = y * CASA;
      if (alto) {
        ctx.fillStyle = parede ? "#000000" : "#ffffff";
        ctx.fillRect(px, py, CASA, CASA);
        return;
      }
      if (!parede) {
        ctx.fillStyle = "#333c57";
        ctx.fillRect(px, py, CASA, CASA);
        ctx.fillStyle = "#29304a";
        ctx.fillRect(px, py, CASA, 1);
        ctx.fillRect(px, py, 1, CASA);
        for (let i = 0; i < 3; i++)
          if (rng() < 0.6)
            ctx.fillRect(px + 2 + Math.floor(rng() * 12), py + 2 + Math.floor(rng() * 12), 2, 1);
        // sombra da parede de cima
        if (andar.paredes[y - 1]?.[x]) {
          ctx.fillStyle = "#1f2438";
          ctx.fillRect(px, py, CASA, 3);
        }
        return;
      }
      ctx.fillStyle = "#566c86";
      ctx.fillRect(px, py, CASA, CASA);
      ctx.fillStyle = "#29366f";
      for (const [fy, desloc] of [
        [4, 0],
        [8, 4],
        [12, 0],
      ] as const) {
        ctx.fillRect(px, py + fy, CASA, 1);
        ctx.fillRect(px + 8 - desloc, py + fy - 3, 1, 3);
      }
      ctx.fillStyle = "#94b0c2";
      ctx.fillRect(px, py, CASA, 1);
    }),
  );
  return c;
}

function desenharEscada(ctx: CanvasRenderingContext2D, andar: Andar, t: number) {
  const x = andar.escada.x * CASA;
  const y = andar.escada.y * CASA;
  const aberta = andar.inimigos.length === 0;
  ctx.fillStyle = "#1a1c2c";
  ctx.fillRect(x + 1, y + 1, 14, 14);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = ["#94b0c2", "#566c86", "#333c57", "#29304a"][i];
    ctx.fillRect(x + 2 + i, y + 2 + i * 3, 12 - i, 3);
  }
  if (aberta) {
    if (Math.floor(t * 3) % 2 === 0 || reduzMovimento()) {
      ctx.fillStyle = "#a7f070";
      ctx.fillRect(x, y, 16, 1);
      ctx.fillRect(x, y + 15, 16, 1);
      ctx.fillRect(x, y, 1, 16);
      ctx.fillRect(x + 15, y, 1, 16);
    }
  } else {
    // grades: a escada só abre com a sala limpa
    ctx.fillStyle = "#ef7d57";
    for (const gx of [2, 7, 12]) ctx.fillRect(x + gx, y + 1, 2, 14);
    ctx.fillRect(x + 1, y + 7, 14, 2);
  }
}

/** Quadro do mapa: aproxima o herói da casa atual e desenha andar, itens, monstros e rota. */
export function desenharMapa(
  ctx: CanvasRenderingContext2D,
  j: EstadoCena,
  andar: Andar,
  fundo: HTMLCanvasElement,
  dt: number,
  t: number,
) {
  const calmo = reduzMovimento();
  const h = j.heroi;
  const k = calmo ? 1 : Math.min(1, dt * 18);
  h.vx += (h.x - h.vx) * k;
  h.vy += (h.y - h.vy) * k;
  const andando = Math.abs(h.x - h.vx) + Math.abs(h.y - h.vy) > 0.05;

  ctx.drawImage(fundo, 0, 0);
  desenharEscada(ctx, andar, t);
  for (const i of andar.itens)
    desenhar(ctx, i.tipo === "bau" ? BAU : POCAO, i.x * CASA, i.y * CASA);
  const quadro = calmo ? 0 : Math.floor(t * 3) % 2;
  for (const m of andar.inimigos) desenhar(ctx, SPRITES[m.tipo][quadro], m.x * CASA, m.y * CASA);
  if (j.rota.length) {
    const fim = j.rota[j.rota.length - 1];
    ctx.fillStyle = "#ffcd75";
    ctx.fillRect(fim.x * CASA + 6, fim.y * CASA + 6, 4, 4);
  }
  desenhar(
    ctx,
    HEROI_FRENTE[andando && !calmo ? Math.floor(t * 10) % 2 : 0],
    h.vx * CASA,
    h.vy * CASA,
    { inverter: h.inverter },
  );
  atualizarParticulas(ctx, j.particulas, dt);
}

/** Quadro da batalha: herói e monstro de lado, investida, piscada e barra de vida. */
export function desenharBatalha(
  ctx: CanvasRenderingContext2D,
  j: EstadoCena,
  b: Batalha,
  dt: number,
  t: number,
) {
  const alto = contrasteAlto();
  const calmo = reduzMovimento();
  ctx.fillStyle = alto ? "#ffffff" : "#29304a";
  ctx.fillRect(0, 0, 176, 72);
  if (alto) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 55, 176, 2);
  } else {
    ctx.fillStyle = "#566c86";
    for (let i = 0; i < 12; i++) ctx.fillRect(i * 16 - (i % 2) * 4, 8 + (i % 3) * 10, 8, 2);
    ctx.fillStyle = "#333c57";
    ctx.fillRect(0, 55, 176, 17);
    ctx.fillStyle = "#94b0c2";
    ctx.fillRect(0, 55, 176, 1);
  }
  j.investida = Math.max(0, j.investida - dt);
  j.pisca = Math.max(0, j.pisca - dt);
  const salto = calmo ? 0 : Math.sin((j.investida / 0.3) * Math.PI) * 22;
  const heroiX = 22 + (j.quemInveste === "heroi" ? salto : 0);
  const monstroX = 110 - (j.quemInveste === "inimigo" ? salto : 0);
  const piscando = j.pisca > 0 && Math.floor(j.pisca * 20) % 2 === 0;
  const quadro = calmo ? 0 : Math.floor(t * 3) % 2;
  desenhar(ctx, HEROI_LADO[0], heroiX, 24, {
    escala: 2,
    branco: piscando && j.quemInveste === "inimigo",
  });
  if (b.inimigo.vida > 0 || j.pisca > 0) {
    desenhar(ctx, SPRITES[b.inimigo.tipo][quadro], monstroX, 24, {
      escala: 2,
      inverter: true,
      branco: piscando && j.quemInveste === "heroi",
    });
  }
  // vida do monstro
  const larguraVida = 34;
  const bx = 110 - 2;
  ctx.fillStyle = "#1a1c2c";
  ctx.fillRect(bx, 8, larguraVida + 2, 7);
  ctx.fillStyle = "#566c86";
  ctx.fillRect(bx + 1, 9, larguraVida, 5);
  ctx.fillStyle = "#b13e53";
  ctx.fillRect(
    bx + 1,
    9,
    Math.round((Math.max(0, j.vidaVisivel) / b.inimigo.vidaMax) * larguraVida),
    5,
  );
  atualizarParticulas(ctx, j.particulas, dt);
}
