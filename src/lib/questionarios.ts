import type { Questao, Registro, Tentativa, TipoQuestao } from "./tipos";

/* Regras da página Questionários: rótulos, histórico de tentativas, resultado e questões manuais. */

export const ROTULO_TIPO: Record<TipoQuestao, string> = {
  definicao: "Definição",
  conceito: "Conceito",
  "certo-errado": "Certo ou errado",
  afirmativas: "Afirmativas",
  exceto: "Exceto",
  numerica: "Valores e prazos",
  lacuna: "Lacuna",
  aplicacao: "Aplicação",
};
export const ROTULO_NIVEL = { facil: "Fácil", medio: "Médio", dificil: "Difícil" } as const;

/** Letra da alternativa: 0 → "A". */
export const letra = (i: number) => String.fromCharCode(65 + i);

/** Tentativas de um questionário: a última e o melhor percentual. */
export function historico(tentativas: Registro<Tentativa>[], questionarioId: string) {
  const ts = tentativas.filter((t) => t.dados.questionarioId === questionarioId);
  const ultima = ts[ts.length - 1]?.dados;
  const melhor = ts.reduce(
    (m, t) => Math.max(m, Math.round((t.dados.acertos / t.dados.total) * 100)),
    0,
  );
  return { total: ts.length, ultima, melhor };
}

export function contarAcertos(questoes: Questao[], respostas: (number | null)[]) {
  return respostas.filter((r, i) => r === questoes[i].correta).length;
}

/** Faixa do resultado: ≥ 70% ótimo, ≥ 50% bom, abaixo disso reler. */
export function avaliarResultado(pct: number) {
  return pct >= 70
    ? { cor: "text-verde", mensagem: "Ótimo! Continue revisando para fixar." }
    : pct >= 50
      ? { cor: "text-ambar", mensagem: "Bom caminho — revise os pontos que errou." }
      : { cor: "text-vermelho", mensagem: "Vale reler o material e tentar de novo." };
}

export const questaoVazia = (): Questao => ({
  enunciado: "",
  alternativas: ["", "", "", ""],
  correta: 0,
  explicacao: "",
});

/** Questões manuais completas: enunciado, 2+ alternativas e a correta preenchida. */
export function questoesManuaisValidas(questoes: Questao[]) {
  return questoes.filter(
    (q) =>
      q.enunciado.trim() &&
      q.alternativas.filter((a) => a.trim()).length >= 2 &&
      q.alternativas[q.correta]?.trim(),
  );
}

/** Tira as alternativas vazias e reajusta o índice da correta. */
export function limparQuestaoManual(q: Questao): Questao {
  const alternativas = q.alternativas.filter((a) => a.trim());
  return { ...q, alternativas, correta: alternativas.indexOf(q.alternativas[q.correta]) };
}
