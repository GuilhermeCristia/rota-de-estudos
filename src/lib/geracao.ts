import { gerarMapaLocal, type MapaGerado } from "./mapa";
import { gerarQuestoesLocal } from "./questoes";
import { gerarResumoLocal } from "./resumo";
import type { Modo, Questao, Resumo, TamanhoResumo } from "./tipos";

/*
 * Regras da página Gerar: o que gerar, como juntar as respostas da IA com o
 * gerador local e o texto do resultado. A chamada à IA e a gravação ficam no hook.
 */

export type AlvoGeracao = "mapa" | "questoes" | "resumo";
export type Alvos = Record<AlvoGeracao, boolean>;

/** "a", "a e b", "a, b e c". */
export function juntarNomes(nomes: string[]) {
  return nomes.length > 1
    ? `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`
    : nomes[0];
}

/** Alvos marcados ao chegar por ?alvo=questoes|resumo (null = manter o padrão). */
export function alvosDaUrl(alvo: string | null): Alvos | null {
  if (alvo === "questoes") return { mapa: false, questoes: true, resumo: false };
  if (alvo === "resumo") return { mapa: false, questoes: false, resumo: true };
  return null;
}

/** Marca/desmarca um alvo; pelo menos uma opção de "O que gerar" fica marcada. */
export function alternarAlvo(alvos: Alvos, alvo: AlvoGeracao): Alvos {
  const novo = { ...alvos, [alvo]: !alvos[alvo] };
  return novo.mapa || novo.questoes || novo.resumo ? novo : alvos;
}

/** Nomes dos alvos marcados, para o botão ("Gerar mapa mental e questionário"). */
export function nomesDosAlvos(alvos: Alvos) {
  const escolhidos = [
    alvos.mapa && "mapa mental",
    alvos.questoes && "questionário",
    alvos.resumo && "resumo",
  ].filter(Boolean) as string[];
  return juntarNomes(escolhidos);
}

/** Texto da caixa "Usar IA", conforme os alvos e o perfil. */
export function descricaoDaIa(alvos: Alvos, modo?: Modo) {
  return [
    alvos.mapa && "mapa com explicações e conexões",
    alvos.questoes &&
      `questões${modo === "concurseiro" ? " no estilo das bancas" : " mais elaboradas"}`,
    alvos.resumo && "resumo escrito com as próprias palavras",
  ]
    .filter(Boolean)
    .join(", ")
    .replace(/^./, (c) => c.toUpperCase());
}

/** PDFs digitalizados (imagem) quase não têm texto. */
export function textoSuficiente(texto: string) {
  return texto.replace(/\s/g, "").length >= 200;
}

export function nomeDoMaterial(titulo: string, nomeArquivo?: string) {
  return titulo.trim() || nomeArquivo?.replace(/\.pdf$/i, "") || "Material de estudo";
}

/** Questões da IA com enunciado, 2+ alternativas e índice da correta válido. */
export function questoesValidas(lista: unknown): Questao[] {
  return ((lista ?? []) as Questao[]).filter(
    (q) =>
      q.enunciado &&
      Array.isArray(q.alternativas) &&
      q.alternativas.length >= 2 &&
      q.correta >= 0 &&
      q.correta < q.alternativas.length,
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any -- respostas da API ainda não validadas */
export interface RespostasIa {
  mapa: PromiseSettledResult<any>;
  questoes: PromiseSettledResult<any>;
  resumo: PromiseSettledResult<any>;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface MaterialGerado {
  mapa: MapaGerado | null;
  origemMapa: "ia" | "local";
  questoes: Questao[];
  origemQuestoes: "ia" | "local";
  resumo: Omit<Resumo, "materiaId"> | null;
  comIa: boolean;
  avisoIa: string;
}

/**
 * Junta as respostas da IA com o gerador local: cada parte pedida que a IA não
 * entregou (ou entregou incompleta, no caso das questões) é feita localmente.
 */
export function montarMaterial(p: {
  texto: string;
  nome: string;
  qtd: number;
  modo?: Modo;
  tamanho: TamanhoResumo;
  alvos: Alvos;
  usouIa: boolean;
  respostas: RespostasIa;
}): MaterialGerado {
  const { texto, nome, qtd, alvos, respostas: r } = p;

  let mapa: MapaGerado | null = null;
  let origemMapa: "ia" | "local" = "local";
  if (alvos.mapa) {
    if (r.mapa.status === "fulfilled" && r.mapa.value.mapa?.texto) {
      mapa = {
        raiz: r.mapa.value.mapa,
        resumo: r.mapa.value.resumo,
        conexoes: r.mapa.value.conexoes,
      };
      origemMapa = "ia";
    } else mapa = gerarMapaLocal(texto, nome);
  }

  let questoes: Questao[] = [];
  let origemQuestoes: "ia" | "local" = "local";
  if (alvos.questoes) {
    if (r.questoes.status === "fulfilled") {
      questoes = questoesValidas(r.questoes.value.questoes);
      if (questoes.length) origemQuestoes = "ia";
    }
    // a IA devolveu menos que o pedido (ou falhou): completa com o gerador local
    if (questoes.length < qtd)
      questoes = [...questoes, ...gerarQuestoesLocal(texto, qtd - questoes.length, p.modo)];
    questoes = questoes.slice(0, qtd);
  }

  let resumo: Omit<Resumo, "materiaId"> | null = null;
  if (alvos.resumo)
    resumo =
      r.resumo.status === "fulfilled" && r.resumo.value.resumo
        ? r.resumo.value.resumo
        : gerarResumoLocal(texto, nome, p.tamanho);

  const partes = [
    { pediu: alvos.mapa, ia: origemMapa === "ia" },
    { pediu: alvos.questoes, ia: origemQuestoes === "ia" },
    { pediu: alvos.resumo, ia: resumo?.origem === "ia" },
  ].filter((x) => x.pediu);
  const comIa = partes.some((x) => x.ia);
  const faltouIa = p.usouIa && partes.some((x) => !x.ia);
  const cota = [r.mapa, r.questoes, r.resumo].some(
    (x) => x.status === "rejected" && x.reason === 429,
  );
  const avisoIa = faltouIa
    ? cota
      ? " A cota gratuita da IA acabou por hoje, então parte do material usou a geração automática."
      : " A IA não respondeu a tudo agora, então parte do material usou a geração automática."
    : "";

  return { mapa, origemMapa, questoes, origemQuestoes, resumo, comIa, avisoIa };
}

/** Mensagem final ("Pronto: mapa mental e questionário com 10 questões (com IA)."). */
export function mensagemDoResultado(p: {
  feitos: string[];
  comIa: boolean;
  avisoIa: string;
  pediuQuestoes: boolean;
  questoes: number;
  qtd: number;
}) {
  const lista = juntarNomes(p.feitos);
  return (
    (lista
      ? `Pronto: ${lista}${p.comIa ? " (com IA)" : ""}.`
      : "Não foi possível gerar questões com este material.") +
    p.avisoIa +
    (p.pediuQuestoes && p.questoes < p.qtd
      ? ` O material rendeu ${p.questoes} das ${p.qtd} questões pedidas; materiais mais longos ou com definições e listas geram mais.`
      : "")
  );
}
