import type { Materia, Partida, Perfil, Registro, Sessao, Tentativa } from "./tipos";

export function inicioDoDia(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function chaveDia(d: Date | string) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

export function inicioDaSemana(d: Date) {
  const x = inicioDoDia(d);
  x.setDate(x.getDate() - x.getDay());
  return x;
}

export interface ResultadoIndice {
  indice: number; // 0-100
  constancia: number; // 0-100
  meta: number; // 0-100
  desempenho: number | null; // 0-100 (null sem questionários)
  minutosSemana: number;
  diasEstudados14: number;
  sequencia: number; // dias seguidos até hoje
}

/**
 * Índice de evolução = média ponderada de:
 *  - Constância (dias estudados nos últimos 14 dias, relativo aos dias disponíveis) — 35%
 *  - Cumprimento da meta semanal de horas — 30%
 *  - Desempenho: acertos nas últimas 15 atividades (questionários e mini games) — 35%
 */
export function calcularIndice(
  perfil: Perfil | null,
  sessoes: Registro<Sessao>[],
  tentativas: Registro<Tentativa>[],
  partidas: Registro<Partida>[] = [],
  hoje = new Date(),
): ResultadoIndice {
  const dias = new Set(sessoes.map((s) => chaveDia(s.dados.data)));

  const limite14 = inicioDoDia(hoje);
  limite14.setDate(limite14.getDate() - 13);
  let diasEstudados14 = 0;
  let diasPossiveis = 0;
  const disponiveis = perfil?.diasDisponiveis?.length
    ? perfil.diasDisponiveis
    : [0, 1, 2, 3, 4, 5, 6];
  for (let i = 0; i < 14; i++) {
    const d = new Date(limite14);
    d.setDate(d.getDate() + i);
    if (disponiveis.includes(d.getDay())) diasPossiveis++;
    if (dias.has(chaveDia(d))) diasEstudados14++;
  }
  const constancia = Math.min(
    100,
    Math.round((diasEstudados14 / Math.max(diasPossiveis, 1)) * 100),
  );

  const semana = inicioDaSemana(hoje);
  const minutosSemana = sessoes
    .filter((s) => new Date(s.dados.data) >= semana)
    .reduce((t, s) => t + s.dados.minutos, 0);
  const metaMin = (perfil?.metaHorasSemana || 10) * 60;
  // proporcional ao ponto da semana em que estamos, para não punir o domingo
  const fracaoSemana = (hoje.getDay() + 1) / 7;
  const meta = Math.min(100, Math.round((minutosSemana / (metaMin * fracaoSemana)) * 100));

  const ultimas = [
    ...tentativas.map((t) => t.dados),
    ...partidas.map((p) => p.dados).filter((p) => p.total > 0),
  ]
    .sort((a, b) => a.data.localeCompare(b.data))
    .slice(-15);
  const desempenho = ultimas.length
    ? Math.round(
        (ultimas.reduce((t, x) => t + x.acertos, 0) /
          Math.max(
            ultimas.reduce((t, x) => t + x.total, 0),
            1,
          )) *
          100,
      )
    : null;

  const indice =
    desempenho === null
      ? Math.round(constancia * 0.55 + meta * 0.45)
      : Math.round(constancia * 0.35 + meta * 0.3 + desempenho * 0.35);

  let sequencia = 0;
  const cursor = inicioDoDia(hoje);
  if (!dias.has(chaveDia(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (dias.has(chaveDia(cursor))) {
    sequencia++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { indice, constancia, meta, desempenho, minutosSemana, diasEstudados14, sequencia };
}

export function rotuloIndice(v: number) {
  if (v >= 85) return "Excelente";
  if (v >= 65) return "Bom ritmo";
  if (v >= 40) return "Em construção";
  return "Hora de retomar";
}

/** Séries para gráficos: minutos por semana (últimas n semanas). */
export function minutosPorSemana(sessoes: Registro<Sessao>[], n = 8, hoje = new Date()) {
  const inicio = inicioDaSemana(hoje);
  return Array.from({ length: n }, (_, i) => {
    const de = new Date(inicio);
    de.setDate(de.getDate() - 7 * (n - 1 - i));
    const ate = new Date(de);
    ate.setDate(ate.getDate() + 7);
    const minutos = sessoes
      .filter((s) => {
        const d = new Date(s.dados.data);
        return d >= de && d < ate;
      })
      .reduce((t, s) => t + s.dados.minutos, 0);
    return {
      rotulo: `${String(de.getDate()).padStart(2, "0")}/${String(de.getMonth() + 1).padStart(2, "0")}`,
      valor: minutos,
    };
  });
}

export function desempenhoPorMateria(
  materias: Registro<Materia>[],
  tentativas: Registro<Tentativa>[],
  sessoes: Registro<Sessao>[],
) {
  return materias.map((m) => {
    const t = tentativas.filter((x) => x.dados.materiaId === m.id);
    const acertos = t.reduce((s, x) => s + x.dados.acertos, 0);
    const total = t.reduce((s, x) => s + x.dados.total, 0);
    const minutos = sessoes
      .filter((s) => s.dados.materiaId === m.id)
      .reduce((s, x) => s + x.dados.minutos, 0);
    return {
      materia: m,
      aproveitamento: total ? Math.round((acertos / total) * 100) : null,
      minutos,
      tentativas: t.length,
    };
  });
}

export function formatarMinutos(min: number) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h}h ${m}min` : `${h}h`;
}
