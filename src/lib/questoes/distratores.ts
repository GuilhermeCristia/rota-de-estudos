import { embaralhar } from "../sorteio";
import { semAcento, STOPWORDS, type Definicao, type Lista } from "../material";
import { igual, regexPalavra } from "./comum";

/* ---------- distratores de termos ---------- */

const SUFIXOS = [
  "ção",
  "ções",
  "dade",
  "mento",
  "agem",
  "ismo",
  "ista",
  "ível",
  "ico",
  "ica",
  "ivo",
  "iva",
  "ência",
  "ância",
  "or",
  "ura",
];
function sufixo(s: string) {
  const w = semAcento(s.split(/\s+/).pop() ?? "");
  return SUFIXOS.find((x) => w.endsWith(semAcento(x))) ?? "";
}

/**
 * Escolhe termos "parecidos" com o original: mesma terminação, mesmo número, mesmo tipo (sigla/palavra).
 * `preferidos` (conceitos definidos no material) ganham prioridade sobre palavras soltas.
 */
export function termosParecidos(
  termo: string,
  candidatos: string[],
  n: number,
  semente: number,
  preferidos?: Set<string>,
) {
  const sigla = termo === termo.toUpperCase() && /\p{L}/u.test(termo);
  const plural = /s$/i.test(termo);
  const nPalavras = termo.split(/\s+/).length;
  const pontuar = (c: string) =>
    (sufixo(c) && sufixo(c) === sufixo(termo) ? 3 : 0) +
    ((c === c.toUpperCase()) === sigla ? 2 : 0) +
    (/s$/i.test(c) === plural ? 1 : 0) +
    (c.split(/\s+/).length === nPalavras ? 1 : 0) +
    (preferidos?.has(semAcento(c)) ? 3 : 0) -
    Math.abs(c.length - termo.length) / 6;
  const raiz = (x: string) => semAcento(x).slice(0, 5);
  const escolhidos: string[] = [];
  for (const c of embaralhar(candidatos, semente).sort((a, b) => pontuar(b) - pontuar(a))) {
    if (escolhidos.length >= n) break;
    if (raiz(c) === raiz(termo) || igual(c, termo) || escolhidos.some((e) => raiz(e) === raiz(c)))
      continue;
    if (regexPalavra(c).test(termo) || regexPalavra(termo).test(c)) continue;
    escolhidos.push(c);
  }
  return escolhidos;
}

/**
 * Intruso com a mesma "cara" dos itens, para não ser óbvio:
 * lista de siglas → outra sigla do texto; itens "Falha por…/Falha de…" → "Falha de <outro conceito>";
 * senão, item de outra lista ou outro conceito definido no material.
 */
export function intrusoParecido(
  l: Lista,
  texto: string,
  listas: Lista[],
  defs: Definicao[],
  nomes: string[],
  semente: number,
) {
  const dentro = (x: string) =>
    l.itens.some((i) => igual(i, x) || regexPalavra(x).test(i)) ||
    regexPalavra(x).test(l.cabecalho);
  // sigla: até 6 caracteres e 2+ maiúsculas (TCP, IaaS)
  const sigla = (s: string) =>
    /^[A-Z][A-Za-z0-9]{1,5}$/.test(s) && (s.match(/[A-Z]/g) ?? []).length >= 2;
  if (l.itens.every(sigla)) {
    // limites com \p{L} (o \b não entende acentos: "TOLERÂNCIA" daria "NCIA")
    const siglas = [
      ...new Set(texto.match(/(?<![\p{L}\d])[A-Z][A-Za-z0-9]{1,5}(?![\p{L}\d])/gu) ?? []),
    ].filter(
      (s) => sigla(s) && !dentro(s) && !/^[IVX]+$/.test(s) && !STOPWORDS.has(s.toLowerCase()),
    );
    return embaralhar(siglas, semente).sort(
      (a, b) => Math.abs(a.length - l.itens[0].length) - Math.abs(b.length - l.itens[0].length),
    )[0];
  }
  const palavras = l.itens.map((i) => i.split(/\s+/));
  const prefixo = palavras[0][0];
  const conector = palavras.find((p) => /^(de|da|do|das|dos|por|em|na|no)$/i.test(p[1] ?? ""))?.[1];
  if (conector && palavras.every((p) => p.length >= 2 && igual(p[0], prefixo))) {
    const nucleo = embaralhar(
      nomes.filter((n) => !/\s/.test(n) && !igual(n, prefixo) && !dentro(n)),
      semente,
    )[0];
    if (nucleo) return `${prefixo} ${conector} ${nucleo.toLowerCase()}`;
  }
  const intrusos = [
    ...listas.filter((o) => o !== l).flatMap((o) => o.itens),
    ...defs.map((d) => d.termo),
  ].filter((x) => !dentro(x));
  return termosParecidos(l.itens[0], intrusos, 1, semente)[0];
}
