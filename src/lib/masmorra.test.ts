import { describe, expect, it } from "vitest";
import {
  caminho,
  geradorAleatorio,
  gerarAndar,
  moverInimigos,
  proximoAlvo,
  TAMANHO,
  TOTAL_ANDARES,
  type Andar,
  type Inimigo,
  type Posicao,
} from "./masmorra";

const SEMENTES = [1, 7, 42, 1234, 99999];
const distancia = (a: Posicao, b: Posicao) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const livre = (andar: Andar, p: Posicao) => andar.paredes[p.y]?.[p.x] === false;

/** Sala vazia (só as paredes da borda) para testar movimento sem sorteio. */
function salaVazia(inimigos: Inimigo[] = []): Andar {
  return {
    numero: 1,
    paredes: Array.from({ length: TAMANHO }, (_, y) =>
      Array.from(
        { length: TAMANHO },
        (_, x) => x === 0 || y === 0 || x === TAMANHO - 1 || y === TAMANHO - 1,
      ),
    ),
    inimigos,
    itens: [],
    escada: { x: 9, y: 1 },
    inicio: { x: 1, y: 9 },
  };
}

function inimigo(tipo: Inimigo["tipo"], x: number, y: number, id = 1): Inimigo {
  return { id, tipo, x, y, vida: 1, vidaMax: 1 };
}

/** rng que devolve sempre o mesmo valor: controla os sorteios dos monstros. */
const fixo = (v: number) => () => v;

describe("geradorAleatorio", () => {
  it("é reproduzível pela semente e fica em [0, 1)", () => {
    const a = geradorAleatorio(42);
    const b = geradorAleatorio(42);
    const valores = Array.from({ length: 200 }, () => a());
    expect(Array.from({ length: 200 }, () => b())).toEqual(valores);
    for (const v of valores) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(geradorAleatorio(43)()).not.toBe(geradorAleatorio(42)());
  });
});

describe("gerarAndar", () => {
  const andares = SEMENTES.flatMap((s) =>
    Array.from({ length: TOTAL_ANDARES }, (_, i) => gerarAndar(i + 1, s)),
  );

  it("é determinístico para a mesma semente", () => {
    expect(gerarAndar(2, 42)).toEqual(gerarAndar(2, 42));
  });

  it("tem borda de paredes e início e escada em cantos opostos", () => {
    for (const a of andares) {
      expect(a.paredes).toHaveLength(TAMANHO);
      for (let i = 0; i < TAMANHO; i++) {
        expect(a.paredes[0][i] && a.paredes[TAMANHO - 1][i]).toBe(true);
        expect(a.paredes[i][0] && a.paredes[i][TAMANHO - 1]).toBe(true);
      }
      expect(livre(a, a.inicio) && livre(a, a.escada)).toBe(true);
      expect(distancia(a.inicio, a.escada)).toBe(2 * (TAMANHO - 3));
    }
  });

  it("deixa todas as casas livres alcançáveis a partir do início", () => {
    for (const a of andares) {
      for (let y = 0; y < TAMANHO; y++)
        for (let x = 0; x < TAMANHO; x++) {
          if (!livre(a, { x, y }) || (x === a.inicio.x && y === a.inicio.y)) continue;
          const vazio = { ...a, inimigos: [] };
          expect(caminho(vazio, a.inicio, { x, y }).length).toBeGreaterThan(0);
        }
    }
  });

  it("põe monstros e itens em casas livres e distintas, longe do início", () => {
    for (const a of andares) {
      const coisas = [...a.inimigos, ...a.itens, a.inicio, a.escada];
      expect(new Set(coisas.map((c) => `${c.x},${c.y}`)).size).toBe(coisas.length);
      for (const c of coisas) expect(livre(a, c)).toBe(true);
      for (const m of a.inimigos.filter((m) => m.tipo !== "prova"))
        expect(distancia(m, a.inicio)).toBeGreaterThanOrEqual(4);
    }
  });

  it("aumenta a dificuldade: monstros e itens por andar e o chefe no último", () => {
    const a = gerarAndar(1, 42);
    const b = gerarAndar(2, 42);
    const c = gerarAndar(TOTAL_ANDARES, 42);
    expect(a.inimigos.map((m) => m.tipo)).toEqual(["gosma", "gosma", "morcego"]);
    expect(b.inimigos.map((m) => m.tipo)).toEqual(["gosma", "morcego", "morcego", "esqueleto"]);
    expect(a.itens.map((i) => i.tipo)).toEqual(["bau"]);
    expect(b.itens.map((i) => i.tipo)).toEqual(["bau", "pocao"]);
    const chefe = c.inimigos.find((m) => m.tipo === "prova")!;
    expect(chefe.vida).toBe(3);
    expect(distancia(chefe, c.escada)).toBe(1);
    expect(a.inimigos.some((m) => m.tipo === "prova")).toBe(false);
  });
});

describe("caminho", () => {
  it("anda casa a casa até o alvo, sem atravessar paredes", () => {
    const a = gerarAndar(2, 7);
    const rota = caminho({ ...a, inimigos: [] }, a.inicio, a.escada);
    expect(rota.at(-1)).toEqual(a.escada);
    let atual = a.inicio;
    for (const p of rota) {
      expect(distancia(atual, p)).toBe(1);
      expect(livre(a, p)).toBe(true);
      atual = p;
    }
  });

  it("é o menor caminho numa sala vazia", () => {
    expect(caminho(salaVazia(), { x: 1, y: 1 }, { x: 4, y: 3 })).toHaveLength(5);
  });

  it("desvia dos monstros, mas pode terminar em um", () => {
    const sala = salaVazia([inimigo("gosma", 2, 1)]);
    const rota = caminho(sala, { x: 1, y: 1 }, { x: 3, y: 1 });
    expect(rota).toHaveLength(4);
    expect(rota.some((p) => p.x === 2 && p.y === 1)).toBe(false);
    expect(caminho(sala, { x: 1, y: 1 }, { x: 2, y: 1 })).toEqual([{ x: 2, y: 1 }]);
  });

  it("devolve vazio para parede ou alvo inalcançável", () => {
    expect(caminho(salaVazia(), { x: 1, y: 1 }, { x: 0, y: 0 })).toEqual([]);
    const fechada = salaVazia();
    fechada.paredes[1][2] = fechada.paredes[2][1] = true;
    expect(caminho(fechada, { x: 5, y: 5 }, { x: 1, y: 1 })).toEqual([]);
  });
});

describe("moverInimigos", () => {
  it("monstro encostado no herói ataca e não anda", () => {
    const m = inimigo("esqueleto", 5, 4);
    const sala = salaVazia([m]);
    expect(moverInimigos(sala, { x: 5, y: 5 }, fixo(0.9))).toBe(m);
    expect([m.x, m.y]).toEqual([5, 4]);
  });

  it("persegue o herói quando está perto, pelo eixo mais longo", () => {
    const m = inimigo("esqueleto", 2, 5);
    expect(moverInimigos(salaVazia([m]), { x: 6, y: 6 }, fixo(0.9))).toBeNull();
    expect([m.x, m.y]).toEqual([3, 5]);
  });

  it("a gosma é lenta: quando o sorteio dá menos de 0,5, fica parada", () => {
    const m = inimigo("gosma", 2, 5);
    moverInimigos(salaVazia([m]), { x: 5, y: 5 }, fixo(0.1));
    expect([m.x, m.y]).toEqual([2, 5]);
    moverInimigos(salaVazia([m]), { x: 5, y: 5 }, fixo(0.9));
    expect([m.x, m.y]).toEqual([3, 5]);
  });

  it("o chefe (prova) nunca sai do lugar", () => {
    const chefe = inimigo("prova", 8, 1);
    moverInimigos(salaVazia([chefe]), { x: 6, y: 1 }, fixo(0.9));
    expect([chefe.x, chefe.y]).toEqual([8, 1]);
  });

  it("não pisa na escada, em itens nem em outro monstro", () => {
    // o esqueleto quer andar para a direita, em (4,5); com a casa ocupada, fica onde está
    const heroi = { x: 6, y: 5 };
    const bloqueios: ((sala: Andar) => void)[] = [
      (sala) => (sala.escada = { x: 4, y: 5 }),
      (sala) => (sala.itens = [{ tipo: "bau", x: 4, y: 5 }]),
      (sala) => sala.inimigos.push(inimigo("prova", 4, 5, 2)),
    ];
    for (const bloquear of bloqueios) {
      const m = inimigo("esqueleto", 3, 5);
      const sala = salaVazia([m]);
      bloquear(sala);
      moverInimigos(sala, heroi, fixo(0.9));
      expect([m.x, m.y]).toEqual([3, 5]);
    }
  });
});

describe("proximoAlvo", () => {
  it("aponta o monstro mais próximo a pé", () => {
    const perto = inimigo("gosma", 3, 1, 1);
    const longe = inimigo("gosma", 8, 8, 2);
    expect(proximoAlvo(salaVazia([longe, perto]), { x: 1, y: 1 })).toBe(perto);
  });

  it("sem monstros, aponta a escada", () => {
    const sala = salaVazia();
    expect(proximoAlvo(sala, { x: 1, y: 1 })).toEqual(sala.escada);
  });
});
