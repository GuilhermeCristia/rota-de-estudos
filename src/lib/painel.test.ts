import { describe, expect, it } from "vitest";
import { materia, registro } from "@/test/dados";
import { desempenhoPorMateria } from "./indice";
import { dicasDoPainel, historicoDeAcertos, questionariosPendentes } from "./painel";
import type { Questionario, Sessao, Tentativa } from "./tipos";

const questionario = (id: string) =>
  registro<Questionario>({ titulo: id, origem: "local", questoes: [] }, id);
const tentativa = (questionarioId: string, acertos: number, data: string, materiaId?: string) =>
  registro<Tentativa>({ questionarioId, materiaId, acertos, total: 10, data });
const sessao = (materiaId: string, minutos: number) =>
  registro<Sessao>({ materiaId, minutos, data: "2026-01-05" });

describe("questionariosPendentes", () => {
  it("lista só os questionários sem nenhuma tentativa, na ordem original", () => {
    const qs = [questionario("a"), questionario("b"), questionario("c")];
    const ts = [tentativa("b", 5, "2026-01-02"), tentativa("b", 7, "2026-01-03")];
    expect(questionariosPendentes(qs, ts).map((q) => q.id)).toEqual(["a", "c"]);
  });
});

describe("historicoDeAcertos", () => {
  it("ordena por data, guarda as últimas e mostra o aproveitamento em %", () => {
    const ts = [
      tentativa("q", 9, "2026-03-10T12:00:00"),
      tentativa("q", 5, "2026-03-01T12:00:00"),
      tentativa("q", 7, "2026-03-05T12:00:00"),
    ];
    expect(historicoDeAcertos(ts, 2)).toEqual([
      { rotulo: "05/03", valor: 70 },
      { rotulo: "10/03", valor: 90 },
    ]);
    expect(historicoDeAcertos(ts)).toHaveLength(3);
  });
});

describe("dicasDoPainel", () => {
  const materias = [materia("Direito"), materia("Português"), materia("Lógica")];

  it("aponta a pior matéria abaixo de 70% e a menos estudada", () => {
    const desempenho = desempenhoPorMateria(
      materias,
      [tentativa("q1", 4, "2026-01-01", "Direito"), tentativa("q2", 8, "2026-01-01", "Português")],
      [sessao("Direito", 60), sessao("Português", 30), sessao("Lógica", 10)],
    );
    const d = dicasDoPainel(desempenho, 80);
    expect(d.pior?.materia.id).toBe("Direito");
    expect(d.pior?.aproveitamento).toBe(40);
    expect(d.menosEstudada?.materia.id).toBe("Lógica");
    expect(d.constancia).toBe(false);
  });

  it("sem dica de aproveitamento a partir de 70% ou sem tentativas", () => {
    const boas = desempenhoPorMateria(materias, [tentativa("q", 7, "2026-01-01", "Direito")], []);
    expect(dicasDoPainel(boas, 80).pior).toBeNull();
    expect(dicasDoPainel(desempenhoPorMateria(materias, [], []), 80).pior).toBeNull();
  });

  it("com uma matéria só, não sugere a menos estudada; constância abaixo de 50 vira dica", () => {
    const d = dicasDoPainel(desempenhoPorMateria([materia("Direito")], [], []), 49);
    expect(d.menosEstudada).toBeNull();
    expect(d.constancia).toBe(true);
  });
});
