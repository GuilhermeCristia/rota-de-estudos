import { describe, expect, it } from "vitest";
import { dia, iso, materia, perfil, registro } from "@/test/dados";
import {
  calcularIndice,
  chaveDia,
  desempenhoPorMateria,
  formatarMinutos,
  inicioDaSemana,
  minutosPorSemana,
  rotuloIndice,
} from "./indice";
import type { Partida, Sessao, Tentativa } from "./tipos";

const SABADO = dia(2026, 1, 10); // último dia da semana: a meta vale inteira
const TODOS_OS_DIAS = perfil({ diasDisponiveis: [0, 1, 2, 3, 4, 5, 6], metaHorasSemana: 10 });

/** Sessões de estudo nos `n` dias que terminam em `ate` (inclusive). */
function sessoes(n: number, minutos: number, ate = SABADO, materiaId = "m") {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(ate);
    d.setDate(d.getDate() - i);
    return registro<Sessao>({ materiaId, minutos, data: d.toISOString() });
  });
}

function tentativa(acertos: number, total: number, data = "2026-01-09", materiaId?: string) {
  return registro<Tentativa>({ questionarioId: "q", acertos, total, data, materiaId });
}

function partida(acertos: number, total: number, data = "2026-01-09") {
  return registro<Partida>({
    jogo: "pares",
    titulo: "Redes",
    pontos: 0,
    acertos,
    total,
    segundos: 60,
    data,
  });
}

describe("calcularIndice", () => {
  it("combina constância 35%, meta 30% e acertos 35%", () => {
    // 7 dias de 14 = 50% de constância; 420 de 600 min = 70% da meta; 9 de 10 = 90%
    const r = calcularIndice(TODOS_OS_DIAS, sessoes(7, 60), [tentativa(9, 10)], [], SABADO);
    expect(r).toMatchObject({ constancia: 50, meta: 70, desempenho: 90, minutosSemana: 420 });
    expect(r.indice).toBe(Math.round(50 * 0.35 + 70 * 0.3 + 90 * 0.35)); // 70
  });

  it("cada componente pesa o que diz a fórmula", () => {
    // só acertos
    expect(calcularIndice(TODOS_OS_DIAS, [], [tentativa(10, 10)], [], SABADO).indice).toBe(35);
    // só constância: estudou os 14 dias, 0 minutos, errou tudo
    const constante = calcularIndice(TODOS_OS_DIAS, sessoes(14, 0), [tentativa(0, 10)], [], SABADO);
    expect(constante).toMatchObject({ constancia: 100, meta: 0, desempenho: 0, indice: 35 });
    // tudo no máximo
    expect(
      calcularIndice(TODOS_OS_DIAS, sessoes(14, 100), [tentativa(5, 5)], [], SABADO).indice,
    ).toBe(100);
  });

  it("sem questionários nem jogos, usa só constância (55%) e meta (45%)", () => {
    const r = calcularIndice(TODOS_OS_DIAS, sessoes(7, 60), [], [], SABADO);
    expect(r.desempenho).toBeNull();
    expect(r.indice).toBe(Math.round(50 * 0.55 + 70 * 0.45)); // 59
  });

  it("constância considera só os dias disponíveis do perfil", () => {
    // seg a sex = 10 dias possíveis em 14; estudou 5
    const r = calcularIndice(perfil(), sessoes(5, 30), [], [], SABADO);
    expect(r.constancia).toBe(50);
    expect(r.diasEstudados14).toBe(5);
  });

  it("a meta é proporcional ao ponto da semana", () => {
    const segunda = dia(2026, 1, 5); // 2 dias de 7 → meta parcial = 600 × 2/7 ≈ 171 min
    const r = calcularIndice(TODOS_OS_DIAS, sessoes(1, 120, segunda), [], [], segunda);
    expect(r.meta).toBe(Math.round((120 / (600 * (2 / 7))) * 100));
  });

  it("limita constância e meta a 100", () => {
    const r = calcularIndice(TODOS_OS_DIAS, sessoes(14, 600), [], [], SABADO);
    expect(r.meta).toBe(100);
    expect(r.constancia).toBe(100);
  });

  it("acertos vêm dos questionários e dos jogos, ignorando partidas sem perguntas", () => {
    const r = calcularIndice(
      TODOS_OS_DIAS,
      [],
      [tentativa(2, 10)],
      [partida(8, 10), partida(0, 0)],
      SABADO,
    );
    expect(r.desempenho).toBe(50);
  });

  it("usa só as 15 atividades mais recentes", () => {
    const antigas = Array.from({ length: 10 }, () => tentativa(0, 10, "2025-12-01"));
    const recentes = Array.from({ length: 15 }, (_, i) =>
      tentativa(10, 10, `2026-01-0${(i % 9) + 1}`),
    );
    expect(
      calcularIndice(TODOS_OS_DIAS, [], [...antigas, ...recentes], [], SABADO).desempenho,
    ).toBe(100);
  });

  it("conta a sequência de dias seguidos, mesmo que hoje ainda não tenha estudado", () => {
    expect(calcularIndice(TODOS_OS_DIAS, sessoes(4, 30), [], [], SABADO).sequencia).toBe(4);
    const ontem = dia(2026, 1, 9);
    expect(calcularIndice(TODOS_OS_DIAS, sessoes(3, 30, ontem), [], [], SABADO).sequencia).toBe(3);
    const anteontem = dia(2026, 1, 8);
    expect(calcularIndice(TODOS_OS_DIAS, sessoes(3, 30, anteontem), [], [], SABADO).sequencia).toBe(
      0,
    );
  });

  it("sem perfil usa todos os dias e meta de 10 h", () => {
    const r = calcularIndice(null, sessoes(7, 60), [], [], SABADO);
    expect(r).toMatchObject({ constancia: 50, meta: 70 });
  });
});

describe("rotuloIndice", () => {
  it.each([
    [100, "Excelente"],
    [85, "Excelente"],
    [84, "Bom ritmo"],
    [65, "Bom ritmo"],
    [40, "Em construção"],
    [39, "Hora de retomar"],
  ])("%i → %s", (v, rotulo) => {
    expect(rotuloIndice(v)).toBe(rotulo);
  });
});

describe("datas e séries", () => {
  it("chaveDia e inicioDaSemana (domingo)", () => {
    expect(chaveDia(dia(2026, 1, 9))).toBe("2026-01-09");
    expect(iso(inicioDaSemana(SABADO))).toBe("2026-01-04");
  });

  it("minutosPorSemana soma as sessões de cada semana", () => {
    const serie = minutosPorSemana(
      [...sessoes(2, 30), ...sessoes(1, 45, dia(2025, 12, 30))],
      3,
      SABADO,
    );
    expect(serie).toEqual([
      { rotulo: "21/12", valor: 0 },
      { rotulo: "28/12", valor: 45 },
      { rotulo: "04/01", valor: 60 },
    ]);
  });

  it("desempenhoPorMateria agrega acertos e minutos", () => {
    const materias = [materia("redes"), materia("direito")];
    const r = desempenhoPorMateria(
      materias,
      [tentativa(3, 4, "2026-01-09", "redes"), tentativa(1, 4, "2026-01-08", "redes")],
      sessoes(2, 25, SABADO, "redes"),
    );
    expect(r.map((x) => [x.materia.id, x.aproveitamento, x.minutos, x.tentativas])).toEqual([
      ["redes", 50, 50, 2],
      ["direito", null, 0, 0],
    ]);
  });

  it("formatarMinutos", () => {
    expect([45, 60, 95, 600].map(formatarMinutos)).toEqual(["45 min", "1h", "1h 35min", "10h"]);
  });
});
