import type { AlvoIa } from "@/lib/limiteIa";
import type { Cartao, ConexaoMapa, NoMapa, Questao, Resumo, TipoQuestao } from "@/lib/tipos";

/*
 * Contrato da rota /api/gerar: o formato da resposta de cada alvo, usado pela rota
 * (que normaliza a saída da IA) e pelo cliente (que lê a resposta). Sem dependências
 * do servidor nem do navegador, para testar.
 */

export interface RespostaIa {
  mapa: { mapa: NoMapa; resumo?: string; conexoes: ConexaoMapa[] };
  questoes: { questoes: Questao[] };
  resumo: { resumo: Omit<Resumo, "materiaId"> };
  cartoes: { cartoes: Pick<Cartao, "frente" | "verso" | "contexto">[] };
}

/** Resposta de um alvo (não compila se um alvo aceito pela rota ficar sem formato). */
export type RespostaDe<A extends AlvoIa> = RespostaIa[A];

/** Falha de um pedido à IA, com o status HTTP (401 sem login, 429 cota, 5xx…). */
export class ErroPedidoIa extends Error {
  constructor(public status: number) {
    super(`A IA respondeu com o status ${status}.`);
    this.name = "ErroPedidoIa";
  }
}

/** True se o motivo da falha foi a cota de uso da IA (429). */
export function ehCotaEsgotada(motivo: unknown) {
  return motivo instanceof ErroPedidoIa && motivo.status === 429;
}

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

const TIPOS_QUESTAO = new Set<TipoQuestao>([
  "definicao",
  "conceito",
  "certo-errado",
  "afirmativas",
  "exceto",
  "numerica",
  "lacuna",
  "aplicacao",
]);
const NIVEIS = new Set(["facil", "medio", "dificil"]);

/** Máximo de questões por pedido (o mesmo limite de `quantidade` em validarPedido). */
const MAX_QUESTOES = 20;
const MAX_ALTERNATIVAS = 6;

/**
 * Questões da IA: só as que têm enunciado, 2 a 6 alternativas de texto e o índice da
 * correta dentro delas. Textos limitados; tipo e nível só quando são valores conhecidos.
 */
export function normalizarQuestoes(entrada: unknown): Questao[] {
  if (!Array.isArray(entrada)) return [];
  const questoes: Questao[] = [];
  for (const item of entrada) {
    if (!item || typeof item !== "object") continue;
    const q = item as Record<string, unknown>;
    const enunciado = texto(q.enunciado, 1500);
    if (!enunciado || !Array.isArray(q.alternativas)) continue;
    const alternativas = q.alternativas.map((a) => texto(a, 500));
    // uma alternativa vazia ou que não é texto deslocaria o índice da correta: descarta a questão
    if (alternativas.length < 2 || alternativas.length > MAX_ALTERNATIVAS) continue;
    if (alternativas.some((a) => !a)) continue;
    const correta = q.correta;
    if (typeof correta !== "number" || !Number.isInteger(correta)) continue;
    if (correta < 0 || correta >= alternativas.length) continue;
    const questao: Questao = { enunciado, alternativas, correta };
    const explicacao = texto(q.explicacao, 1500);
    if (explicacao) questao.explicacao = explicacao;
    if (typeof q.tipo === "string" && TIPOS_QUESTAO.has(q.tipo as TipoQuestao))
      questao.tipo = q.tipo as TipoQuestao;
    if (typeof q.nivel === "string" && NIVEIS.has(q.nivel))
      questao.nivel = q.nivel as Questao["nivel"];
    questoes.push(questao);
    if (questoes.length === MAX_QUESTOES) break;
  }
  return questoes;
}

/** Cartões da IA: textos limitados e frente que seja de fato uma pergunta (ou lacuna). */
export function normalizarCartoes(entrada: unknown): RespostaIa["cartoes"]["cartoes"] {
  if (!Array.isArray(entrada)) return [];
  return entrada
    .map((c) => {
      const r = (c ?? {}) as Record<string, unknown>;
      return {
        contexto: texto(r.contexto, 80) || undefined,
        frente: texto(r.frente, 400),
        verso: texto(r.verso, 800),
      };
    })
    .filter((c) => c.frente && c.verso && (/\?\s*$/.test(c.frente) || /_{3,}/.test(c.frente)))
    .slice(0, 40);
}
