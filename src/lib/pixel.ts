import { PALETA, type Sprite } from "./sprites";

/*
 * Motor de desenho dos jogos em pixel art: sprites em cache (cada um vira um canvas),
 * números em fonte de bitmap, partículas e efeitos sonoros simples (Web Audio).
 * Tudo é desenhado em resolução baixa; a escala fica por conta de TelaPixel.
 */

type Variante = "normal" | "branco";

const cache = new WeakMap<Sprite, Partial<Record<Variante, HTMLCanvasElement>>>();

function folha(sprite: Sprite, variante: Variante) {
  const noCache = cache.get(sprite) ?? {};
  const pronto = noCache[variante];
  if (pronto) return pronto;
  const c = document.createElement("canvas");
  c.width = Math.max(...sprite.map((l) => l.length));
  c.height = sprite.length;
  const ctx = c.getContext("2d")!;
  sprite.forEach((linha, y) => {
    [...linha].forEach((ch, x) => {
      const cor = PALETA[ch];
      if (!cor) return;
      ctx.fillStyle = variante === "branco" ? "#ffffff" : cor;
      ctx.fillRect(x, y, 1, 1);
    });
  });
  noCache[variante] = c;
  cache.set(sprite, noCache);
  return c;
}

export function desenhar(
  ctx: CanvasRenderingContext2D,
  sprite: Sprite,
  x: number,
  y: number,
  op: { inverter?: boolean; branco?: boolean; escala?: number } = {},
) {
  const img = folha(sprite, op.branco ? "branco" : "normal");
  const e = op.escala ?? 1;
  const px = Math.round(x);
  const py = Math.round(y);
  if (op.inverter) {
    ctx.save();
    ctx.translate(px + img.width * e, py);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, img.width * e, img.height * e);
    ctx.restore();
  } else {
    ctx.drawImage(img, px, py, img.width * e, img.height * e);
  }
}

/** Fonte de bitmap 3×5 para os números que aparecem dentro do canvas. */
const DIGITOS: Record<string, string> = {
  "0": "111101101101111",
  "1": "010110010010111",
  "2": "111001111100111",
  "3": "111001111001111",
  "4": "101101111001001",
  "5": "111100111001111",
  "6": "111100111101111",
  "7": "111001010010010",
  "8": "111101111101111",
  "9": "111101111001111",
  "+": "000010111010000",
  "-": "000000111000000",
  x: "000101010101000",
};

export function textoPixel(
  ctx: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  cor = "#f4f4f4",
  contorno = "#1a1c2c",
) {
  let cx = Math.round(x - (texto.length * 4 - 1) / 2);
  const py = Math.round(y);
  for (const ch of texto) {
    const d = DIGITOS[ch];
    if (d) {
      for (const camada of [contorno, cor]) {
        ctx.fillStyle = camada;
        for (let i = 0; i < 15; i++) {
          if (d[i] !== "1") continue;
          const a = cx + (i % 3);
          const b = py + Math.floor(i / 3);
          if (camada === cor) ctx.fillRect(a, b, 1, 1);
          else ctx.fillRect(a - 1, b - 1, 3, 3);
        }
      }
    }
    cx += 4;
  }
}

/* ---------- Partículas e textos flutuantes ---------- */

export interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vida: number;
  cor: string;
  texto?: string;
}

export function explosao(lista: Particula[], x: number, y: number, cores: string[], n = 14) {
  if (reduzMovimento() || contrasteAlto()) return;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + Math.random();
    const v = 20 + Math.random() * 45;
    lista.push({
      x,
      y,
      vx: Math.cos(ang) * v,
      vy: Math.sin(ang) * v - 15,
      vida: 0.35 + Math.random() * 0.35,
      cor: cores[i % cores.length],
    });
  }
}

export function flutuar(lista: Particula[], x: number, y: number, texto: string, cor = "#ffcd75") {
  lista.push({ x, y, vx: 0, vy: -22, vida: 0.9, cor, texto });
}

export function atualizarParticulas(ctx: CanvasRenderingContext2D, lista: Particula[], dt: number) {
  for (let i = lista.length - 1; i >= 0; i--) {
    const p = lista[i];
    p.vida -= dt;
    if (p.vida <= 0) {
      lista.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.texto) {
      textoPixel(ctx, p.texto, p.x, p.y, p.cor);
    } else {
      p.vy += 120 * dt;
      ctx.fillStyle = p.cor;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    }
  }
}

/* ---------- Preferências de acessibilidade ---------- */

export function reduzMovimento() {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function contrasteAlto() {
  return typeof document !== "undefined" && document.documentElement.dataset.contraste === "alto";
}

/* ---------- Efeitos sonoros (desligados por padrão: muita gente joga em biblioteca) ---------- */

export type Som = "passo" | "acerto" | "erro" | "item" | "vitoria" | "derrota" | "tiro";

const NOTAS: Record<Som, [number, number][]> = {
  passo: [[140, 0.03]],
  acerto: [
    [660, 0.07],
    [880, 0.1],
  ],
  erro: [
    [220, 0.1],
    [150, 0.16],
  ],
  item: [
    [520, 0.06],
    [780, 0.06],
    [1040, 0.09],
  ],
  tiro: [
    [900, 0.04],
    [500, 0.05],
  ],
  vitoria: [
    [523, 0.1],
    [659, 0.1],
    [784, 0.1],
    [1047, 0.22],
  ],
  derrota: [
    [330, 0.14],
    [262, 0.14],
    [196, 0.26],
  ],
};

let audio: AudioContext | null = null;

export function tocarSom(som: Som) {
  try {
    audio ??= new AudioContext();
    let t = audio.currentTime;
    for (const [freq, dur] of NOTAS[som]) {
      const osc = audio.createOscillator();
      const vol = audio.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      vol.gain.setValueAtTime(0.04, t);
      vol.gain.linearRampToValueAtTime(0, t + dur);
      osc.connect(vol).connect(audio.destination);
      osc.start(t);
      osc.stop(t + dur);
      t += dur;
    }
  } catch {
    /* navegador sem Web Audio: segue sem som */
  }
}
