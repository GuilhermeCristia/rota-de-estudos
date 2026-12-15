/*
 * Regras da Masmorra do Saber, sem nada de tela: geração dos andares, caminho
 * (usado no toque e no botão de ir até o alvo) e o passo dos monstros.
 */

export const TAMANHO = 11;
export const TOTAL_ANDARES = 3;

export interface Posicao {
  x: number;
  y: number;
}

export type TipoInimigo = "gosma" | "morcego" | "esqueleto" | "prova";

export interface Inimigo extends Posicao {
  id: number;
  tipo: TipoInimigo;
  vida: number;
  vidaMax: number;
}

export interface ItemAndar extends Posicao {
  tipo: "bau" | "pocao";
}

export interface Andar {
  numero: number;
  paredes: boolean[][]; // [y][x]
  inimigos: Inimigo[];
  itens: ItemAndar[];
  escada: Posicao;
  inicio: Posicao;
}

const VIDA: Record<TipoInimigo, number> = { gosma: 1, morcego: 1, esqueleto: 2, prova: 3 };
export const NOME_INIMIGO: Record<TipoInimigo, string> = {
  gosma: "Gosma",
  morcego: "Morcego",
  esqueleto: "Esqueleto",
  prova: "Prova Viva",
};

const DIRECOES: Posicao[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function geradorAleatorio(semente: number) {
  let s = semente >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Distância a pé de `de` até cada casa (-1 = inalcançável). */
function distancias(paredes: boolean[][], de: Posicao) {
  const dist = paredes.map((l) => l.map(() => -1));
  dist[de.y][de.x] = 0;
  const fila = [de];
  for (let i = 0; i < fila.length; i++) {
    const p = fila[i];
    for (const d of DIRECOES) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      if (paredes[n.y]?.[n.x] !== false || dist[n.y][n.x] >= 0) continue;
      dist[n.y][n.x] = dist[p.y][p.x] + 1;
      fila.push(n);
    }
  }
  return dist;
}

function tudoConectado(paredes: boolean[][], de: Posicao) {
  const dist = distancias(paredes, de);
  return paredes.every((l, y) => l.every((parede, x) => parede || dist[y][x] >= 0));
}

export function gerarAndar(numero: number, semente: number): Andar {
  const rng = geradorAleatorio(semente + numero * 7919);
  const inteiro = (n: number) => Math.floor(rng() * n);
  const paredes = Array.from({ length: TAMANHO }, (_, y) =>
    Array.from(
      { length: TAMANHO },
      (_, x) => x === 0 || y === 0 || x === TAMANHO - 1 || y === TAMANHO - 1,
    ),
  );

  // cantos opostos (sorteados) para atravessar a sala inteira
  const invX = rng() < 0.5;
  const invY = rng() < 0.5;
  const canto = (x: number, y: number): Posicao => ({
    x: invX ? TAMANHO - 1 - x : x,
    y: invY ? TAMANHO - 1 - y : y,
  });
  const inicio = canto(1, TAMANHO - 2);
  const escada = canto(TAMANHO - 2, 1);

  // blocos de parede: só ficam se a sala continuar toda conectada
  for (let tentativa = 0; tentativa < 16; tentativa++) {
    const x = 2 + inteiro(TAMANHO - 4);
    const y = 2 + inteiro(TAMANHO - 4);
    const horizontal = rng() < 0.5;
    const casas = [0, 1, 2]
      .slice(0, 2 + inteiro(2))
      .map((i) => (horizontal ? { x: x + i, y } : { x, y: y + i }));
    const livres = casas.filter((c) => c.x < TAMANHO - 1 && c.y < TAMANHO - 1);
    if (
      livres.some(
        (c) =>
          Math.abs(c.x - inicio.x) + Math.abs(c.y - inicio.y) < 2 ||
          Math.abs(c.x - escada.x) + Math.abs(c.y - escada.y) < 2,
      )
    )
      continue;
    livres.forEach((c) => (paredes[c.y][c.x] = true));
    if (!tudoConectado(paredes, inicio)) livres.forEach((c) => (paredes[c.y][c.x] = false));
  }

  const dist = distancias(paredes, inicio);
  const casas: Posicao[] = [];
  paredes.forEach((l, y) => l.forEach((parede, x) => !parede && casas.push({ x, y })));
  const ocupadas = new Set([`${inicio.x},${inicio.y}`, `${escada.x},${escada.y}`]);
  const sortear = (minimo: number): Posicao => {
    const opcoes = casas.filter((c) => dist[c.y][c.x] >= minimo && !ocupadas.has(`${c.x},${c.y}`));
    const p = opcoes[inteiro(opcoes.length)] ?? casas.find((c) => !ocupadas.has(`${c.x},${c.y}`))!;
    ocupadas.add(`${p.x},${p.y}`);
    return p;
  };

  const tipos: TipoInimigo[][] = [
    ["gosma", "gosma", "morcego"],
    ["gosma", "morcego", "morcego", "esqueleto"],
    ["esqueleto", "morcego"],
  ];
  const inimigos: Inimigo[] = tipos[numero - 1].map((tipo, i) => ({
    id: numero * 100 + i,
    tipo,
    ...sortear(4),
    vida: VIDA[tipo],
    vidaMax: VIDA[tipo],
  }));
  if (numero === TOTAL_ANDARES) {
    // o chefe guarda a escada: fica parado ao lado dela
    const vizinha =
      DIRECOES.map((d) => ({ x: escada.x + d.x, y: escada.y + d.y })).find(
        (p) => !paredes[p.y][p.x] && !ocupadas.has(`${p.x},${p.y}`),
      ) ?? sortear(4);
    ocupadas.add(`${vizinha.x},${vizinha.y}`);
    inimigos.push({
      id: numero * 100 + 9,
      tipo: "prova",
      ...vizinha,
      vida: VIDA.prova,
      vidaMax: VIDA.prova,
    });
  }
  const itens: ItemAndar[] = [{ tipo: "bau", ...sortear(3) }];
  if (numero > 1) itens.push({ tipo: "pocao", ...sortear(2) });
  return { numero, paredes, inimigos, itens, escada, inicio };
}

/** Caminho a pé até `alvo` (sem a casa de partida), desviando dos monstros. O alvo pode estar ocupado. */
export function caminho(andar: Andar, de: Posicao, alvo: Posicao): Posicao[] {
  if (andar.paredes[alvo.y]?.[alvo.x] !== false) return [];
  const chave = (p: Posicao) => p.x + p.y * TAMANHO;
  const ocupada = new Set(andar.inimigos.map(chave));
  const veio = new Map<number, Posicao>();
  const fila = [de];
  const vistos = new Set([chave(de)]);
  for (let i = 0; i < fila.length; i++) {
    const p = fila[i];
    if (p.x === alvo.x && p.y === alvo.y) {
      const rota: Posicao[] = [];
      for (let q = p; chave(q) !== chave(de); q = veio.get(chave(q))!) rota.unshift(q);
      return rota;
    }
    for (const d of DIRECOES) {
      const n = { x: p.x + d.x, y: p.y + d.y };
      const ehAlvo = n.x === alvo.x && n.y === alvo.y;
      if (
        andar.paredes[n.y]?.[n.x] !== false ||
        vistos.has(chave(n)) ||
        (ocupada.has(chave(n)) && !ehAlvo)
      )
        continue;
      vistos.add(chave(n));
      veio.set(chave(n), p);
      fila.push(n);
    }
  }
  return [];
}

/** O que os monstros fazem depois de cada passo; devolve quem encostou no herói e parte para a batalha. */
export function moverInimigos(andar: Andar, heroi: Posicao, rng: () => number): Inimigo | null {
  let atacante: Inimigo | null = null;
  const livre = (p: Posicao, quem: Inimigo) =>
    andar.paredes[p.y]?.[p.x] === false &&
    !(p.x === heroi.x && p.y === heroi.y) &&
    !(p.x === andar.escada.x && p.y === andar.escada.y) &&
    !andar.itens.some((i) => i.x === p.x && i.y === p.y) &&
    !andar.inimigos.some((o) => o !== quem && o.x === p.x && o.y === p.y);
  for (const m of andar.inimigos) {
    if (m.tipo === "prova") continue;
    const dx = heroi.x - m.x;
    const dy = heroi.y - m.y;
    const longe = Math.abs(dx) + Math.abs(dy);
    if (longe === 1) {
      atacante ??= m;
      continue;
    }
    const persegue = longe <= (m.tipo === "esqueleto" ? 5 : 4);
    // a gosma é lenta, o morcego voa torto
    if (m.tipo === "gosma" && rng() < 0.5) continue;
    let opcoes: Posicao[];
    if (persegue && !(m.tipo === "morcego" && rng() < 0.4)) {
      const eixoX = { x: Math.sign(dx), y: 0 };
      const eixoY = { x: 0, y: Math.sign(dy) };
      opcoes = Math.abs(dx) >= Math.abs(dy) ? [eixoX, eixoY] : [eixoY, eixoX];
    } else {
      opcoes = [...DIRECOES].sort(() => rng() - 0.5);
    }
    const passo = opcoes
      .filter((d) => d.x || d.y)
      .find((d) => livre({ x: m.x + d.x, y: m.y + d.y }, m));
    if (passo && (persegue || rng() < 0.6)) {
      m.x += passo.x;
      m.y += passo.y;
    }
  }
  return atacante;
}

/** Monstro mais próximo a pé; sem monstros, a escada. */
export function proximoAlvo(andar: Andar, heroi: Posicao): Posicao {
  const rotas = andar.inimigos
    .map((m) => ({ m, rota: caminho(andar, heroi, m) }))
    .filter((r) => r.rota.length);
  rotas.sort((a, b) => a.rota.length - b.rota.length);
  return rotas[0]?.m ?? andar.escada;
}

/* ---------- regras de pontuação, mensagens e teclas ---------- */

export const VIDAS = 5;

/** Pontos de um acerto: 20, mais 5 por acerto seguido (até +25). */
export function pontosDoAcerto(combo: number) {
  return 20 + Math.min(combo - 1, 5) * 5;
}

/** Pontuação final: quem vence ganha 30 por coração restante. */
export function pontuacaoFinal(pontos: number, venceu: boolean, coracoes: number) {
  return pontos + (venceu ? coracoes * 30 : 0);
}

/** Bônus por derrotar o monstro (só a Prova Viva dá). */
export function bonusDoMonstro(tipo: TipoInimigo) {
  return tipo === "prova" ? 100 : 0;
}

export function mensagemDoAndar(numero: number, monstros: number) {
  return numero === TOTAL_ANDARES
    ? "Último andar: a Prova Viva guarda a escada!"
    : `Andar ${numero} de ${TOTAL_ANDARES}: derrote os ${monstros} monstros para abrir a escada.`;
}

export function mensagemEscadaTrancada(faltam: number) {
  return `A escada está trancada: faltam ${faltam} ${faltam === 1 ? "monstro" : "monstros"}.`;
}

export function mensagemDoItem(item: ItemAndar, vidaCheia: boolean) {
  if (vidaCheia) return "Você achou 40 pontos de bônus!";
  return item.tipo === "bau"
    ? "Baú aberto: você recuperou um coração!"
    : "Poção: você recuperou um coração!";
}

export function mensagemDeVitoria(tipo: TipoInimigo, faltam: number) {
  return faltam
    ? `${NOME_INIMIGO[tipo]} derrotado! Faltam ${faltam}.`
    : "Sala limpa: a escada abriu! Vá até ela.";
}

/** Direção de uma tecla (setas ou WASD), ou undefined. */
export function direcaoDaTecla(tecla: string): [number, number] | undefined {
  const d: Record<string, [number, number]> = {
    arrowup: [0, -1],
    w: [0, -1],
    arrowdown: [0, 1],
    s: [0, 1],
    arrowleft: [-1, 0],
    a: [-1, 0],
    arrowright: [1, 0],
    d: [1, 0],
  };
  return d[tecla.toLowerCase()];
}
