import type { desempenhoPorMateria } from "./indice";
import type { Questionario, Registro, Tentativa } from "./tipos";

/* Regras derivadas do painel: o que está pendente, o histórico de acertos e onde focar. */

type DesempenhoMateria = ReturnType<typeof desempenhoPorMateria>[number];

/** Questionários que ainda não têm nenhuma tentativa. */
export function questionariosPendentes(
  questionarios: Registro<Questionario>[],
  tentativas: Registro<Tentativa>[],
) {
  const feitos = new Set(tentativas.map((t) => t.dados.questionarioId));
  return questionarios.filter((q) => !feitos.has(q.id));
}

/** Aproveitamento (%) das últimas tentativas, da mais antiga para a mais nova, com a data DD/MM. */
export function historicoDeAcertos(tentativas: Registro<Tentativa>[], limite = 20) {
  return [...tentativas]
    .sort((a, b) => a.dados.data.localeCompare(b.dados.data))
    .slice(-limite)
    .map((t) => ({
      rotulo: new Date(t.dados.data).toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
      }),
      valor: Math.round((t.dados.acertos / t.dados.total) * 100),
    }));
}

/**
 * Dicas de "Onde focar": a matéria com pior aproveitamento (se abaixo de 70%), a menos
 * estudada (se houver mais de uma matéria) e constância baixa (abaixo de 50).
 */
export function dicasDoPainel(porMateria: DesempenhoMateria[], constancia: number) {
  const pior = porMateria
    .filter((m) => m.aproveitamento !== null)
    .sort((a, b) => a.aproveitamento! - b.aproveitamento!)[0];
  const menosEstudada = [...porMateria].sort((a, b) => a.minutos - b.minutos)[0];
  return {
    pior:
      pior && pior.aproveitamento! < 70 ? { ...pior, aproveitamento: pior.aproveitamento! } : null,
    menosEstudada: menosEstudada && porMateria.length > 1 ? menosEstudada : null,
    constancia: constancia < 50,
  };
}
