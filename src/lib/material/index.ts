/*
 * Análise do material de estudo (sem IA): como o texto do PDF ou colado é lido.
 *
 * - Texto: normalização, frases, palavras-chave, títulos de seção.
 * - Mineração: frases por seção, definições ("X é…", "Entende-se por X…", "X: …"),
 *   listas (frases com enumerações e itens com marcadores) e substantivos.
 * - Falsificar: altera uma frase verdadeira (antônimo, negação, número) para virar falsa.
 *
 * Questões, mapa mental, resumo e jogos dependem só deste ponto de entrada.
 */

export { falsificar, numerosProximos, RE_ANO, RE_NUMERO } from "./falsificar";
export {
  extrairDefinicoes,
  extrairFrases,
  extrairListas,
  substantivos,
  type Definicao,
  type Frase,
  type Lista,
} from "./mineracao";
export {
  detectarTitulo,
  encurtar,
  escapar,
  frases,
  maiuscula,
  mascararTermo,
  normalizarTexto,
  palavrasChave,
  semAcento,
  semPontoFinal,
  STOPWORDS,
  tituloIsolado,
} from "./texto";
