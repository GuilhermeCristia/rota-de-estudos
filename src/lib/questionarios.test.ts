import { describe, expect, it } from "vitest";
import { registro } from "@/test/dados";
import {
  avaliarResultado,
  contarAcertos,
  historico,
  letra,
  limparQuestaoManual,
  questaoVazia,
  questoesManuaisValidas,
} from "./questionarios";
import type { Questao } from "./tipos";

const q = (correta: number, alternativas = ["a", "b", "c", "d"], enunciado = "?"): Questao => ({
  enunciado,
  alternativas,
  correta,
});
const tentativa = (questionarioId: string, acertos: number, total: number) =>
  registro({ questionarioId, acertos, total, data: "2026-12-01" });

describe("questionários", () => {
  it("letra das alternativas", () => {
    expect([0, 1, 3].map(letra)).toEqual(["A", "B", "D"]);
  });

  it("historico pega a última tentativa e o melhor percentual do questionário", () => {
    const ts = [tentativa("q1", 7, 10), tentativa("q2", 10, 10), tentativa("q1", 5, 10)];
    const h = historico(ts, "q1");
    expect(h.total).toBe(2);
    expect(h.ultima?.acertos).toBe(5);
    expect(h.melhor).toBe(70);
    expect(historico(ts, "nada")).toEqual({ total: 0, ultima: undefined, melhor: 0 });
  });

  it("contarAcertos ignora respostas em branco", () => {
    expect(contarAcertos([q(0), q(1), q(2)], [0, null, 1])).toBe(1);
  });

  it("avaliarResultado nas faixas de 70% e 50%", () => {
    expect(avaliarResultado(70).cor).toBe("text-verde");
    expect(avaliarResultado(69).cor).toBe("text-ambar");
    expect(avaliarResultado(50).cor).toBe("text-ambar");
    expect(avaliarResultado(49).mensagem).toBe("Vale reler o material e tentar de novo.");
  });

  it("questões manuais: valida e limpa as alternativas vazias", () => {
    const completa = q(2, ["a", "", "c", ""]);
    const semCorreta = q(1, ["a", "", "c", ""]);
    const semEnunciado = q(0, ["a", "b", "", ""], " ");
    expect(questoesManuaisValidas([completa, semCorreta, semEnunciado, questaoVazia()])).toEqual([
      completa,
    ]);
    expect(limparQuestaoManual(completa)).toEqual({
      ...completa,
      alternativas: ["a", "c"],
      correta: 1,
    });
  });
});
