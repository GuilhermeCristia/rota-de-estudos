/*
 * Gerador local (sem IA) de questionários.
 *
 * 1. Mineração: o texto é dividido em seções (pelos títulos) e frases; daí saem
 *    definições ("X é…", "Entende-se por X…", "X: …"), enumerações (frases com
 *    listas e listas com marcadores), valores numéricos e frases-chave.
 * 2. Candidatas: cada achado vira uma ou mais questões de 7 tipos (definição,
 *    conceito, certo/errado, afirmativas I-II-III, EXCETO, numérica, lacuna), com
 *    distratores do próprio material (definições de outros conceitos, itens de
 *    outras listas, números próximos, frases alteradas por antônimos).
 * 3. Montagem: mistura de tipos conforme o perfil, cobertura das seções, sem
 *    repetir trechos, e posição da alternativa correta equilibrada entre A–D.
 */

export { maiuscula, semPontoFinal, type Frase } from "./comum";
export { falsificar } from "./falsificar";
export { gerarQuestoesLocal } from "./gerar";
export {
  extrairDefinicoes,
  extrairFrases,
  extrairListas,
  type Definicao,
  type Lista,
} from "./mineracao";
