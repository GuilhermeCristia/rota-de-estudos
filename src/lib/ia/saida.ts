import type { PedidoIa } from "@/lib/limiteIa";
import { normalizarConexoes, normalizarNo } from "@/lib/mapa";
import { normalizarResumo } from "@/lib/resumo";
import { normalizarCartoes, normalizarQuestoes, type RespostaDe } from "./resposta";

/**
 * Lê o texto devolvido pela IA (um JSON, às vezes cercado de texto) e o normaliza no
 * formato de resposta do alvo. Lança erro se não houver JSON ou se o mapa ou o resumo vierem vazios.
 */
export function interpretarSaida<A extends PedidoIa["alvo"]>(
  saida: string,
  pedido: Pick<PedidoIa, "titulo" | "tamanho"> & { alvo: A },
): RespostaDe<A> {
  const inicio = saida.indexOf("{");
  const fim = saida.lastIndexOf("}");
  const json = JSON.parse(saida.slice(inicio, fim + 1));
  return respostaDoAlvo(json, pedido) as RespostaDe<A>;
}

function respostaDoAlvo(
  json: Record<string, unknown>,
  { alvo, titulo, tamanho }: Pick<PedidoIa, "alvo" | "titulo" | "tamanho">,
): RespostaDe<PedidoIa["alvo"]> {
  if (alvo === "questoes") return { questoes: normalizarQuestoes(json.questoes) };
  if (alvo === "cartoes") return { cartoes: normalizarCartoes(json.cartoes) };
  if (alvo === "resumo") {
    const resumo = normalizarResumo(json, titulo, tamanho);
    if (!resumo) throw new Error("resumo vazio");
    return { resumo };
  }
  // textos limitados, tipos válidos, conexões só entre nós que existem
  const mapa = normalizarNo(json.mapa);
  if (!mapa?.filhos?.length) throw new Error("mapa vazio");
  return {
    mapa,
    resumo: typeof json.resumo === "string" ? json.resumo.trim().slice(0, 800) : undefined,
    conexoes: normalizarConexoes(json.conexoes, mapa),
  };
}
