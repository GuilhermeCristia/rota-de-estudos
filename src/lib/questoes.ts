import {
  detectarTitulo,
  embaralhar,
  encurtar,
  escapar,
  frases,
  normalizarTexto,
  tituloIsolado,
  palavrasChave,
  pontuarFrase,
  semAcento,
  STOPWORDS,
} from "./gerador";
import type { Modo, Questao, TipoQuestao } from "./tipos";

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

export interface Frase {
  texto: string;
  secao?: string;
  i: number;
  pontos: number;
}

interface Candidata {
  questao: Questao;
  frases: number[]; // índices das frases usadas (não se repetem entre questões)
  secao?: string;
  pontos: number;
  variantes?: [Questao, Questao]; // certo/errado: versão verdadeira e falsa, escolhida depois para equilibrar
}

const NIVEL: Record<TipoQuestao, Questao["nivel"]> = {
  lacuna: "facil",
  conceito: "facil",
  definicao: "medio",
  numerica: "medio",
  exceto: "medio",
  "certo-errado": "medio",
  afirmativas: "dificil",
  aplicacao: "dificil", // só a IA gera
};

/** Peso de cada tipo na prova, por perfil (concurseiro: mais Certo/Errado e afirmativas). */
const MISTURA: Record<Modo, [TipoQuestao, number][]> = {
  universitario: [
    ["definicao", 3],
    ["conceito", 2],
    ["certo-errado", 2],
    ["afirmativas", 1],
    ["lacuna", 1],
    ["exceto", 1],
    ["numerica", 1],
  ],
  concurseiro: [
    ["certo-errado", 3],
    ["definicao", 2],
    ["afirmativas", 2],
    ["numerica", 2],
    ["conceito", 1],
    ["exceto", 1],
    ["lacuna", 1],
  ],
};

/* ---------- utilitários ---------- */

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 7) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h) || 1;
}

const igual = (a: string, b: string) =>
  semAcento(a).replace(/\W+/g, " ").trim() === semAcento(b).replace(/\W+/g, " ").trim();

export function maiuscula(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function semPontoFinal(s: string) {
  return s.replace(/[\s.;:]+$/, "");
}

function regexPalavra(termo: string, flags = "iu") {
  return new RegExp(`(^|[^\\p{L}])(${escapar(termo)})(?=[^\\p{L}]|$)`, flags);
}

function trecho(f: Frase) {
  return `Trecho do material${f.secao ? ` (${f.secao})` : ""}: "${f.texto}"`;
}

/* ---------- 1. mineração ---------- */

export function extrairFrases(texto: string, chaves: Set<string>): Frase[] {
  const saida: Frase[] = [];
  let secao: string | undefined;
  let bloco: string[] = [];
  const despejar = () => {
    for (const f of frases(bloco.join("\n")))
      saida.push({ texto: f, secao, i: saida.length, pontos: pontuarFrase(f, chaves) });
    bloco = [];
  };
  const linhas = texto.split("\n");
  for (const [i, linha] of linhas.entries()) {
    if (detectarTitulo(linha) !== null || tituloIsolado(linhas, i)) {
      despejar();
      secao = encurtar(linha.trim(), 70);
    } else bloco.push(linha);
  }
  despejar();
  return saida;
}

export interface Definicao {
  termo: string;
  verbo: string;
  definicao: string;
  frase: Frase;
}

const DEMONSTRATIVOS = new Set(
  "isso isto esse essa este esta aquele aquela aquilo ele ela eles elas tal qual que onde quando como seu sua nao tambem ainda assim neste nesta nesse nessa dai entao alem outro outra cada todo toda".split(
    " ",
  ),
);

function termoValido(t: string) {
  const palavras = t.trim().split(/\s+/);
  if (palavras.length > 6 || t.length < 3) return false;
  if (DEMONSTRATIVOS.has(semAcento(palavras[0]))) return false;
  if (/[,;()"“”]|\d{3,}/.test(t)) return false;
  if (/(^|\s)(não|nao|também|mais|muito|ainda|já)(\s|$)/iu.test(t)) return false;
  return palavras.some((p) => p.length >= 4 && !STOPWORDS.has(semAcento(p)));
}

const VERBOS_DEF =
  "é|são|consiste em|consistem em|corresponde a|correspondem a|refere-se a|referem-se a|define-se como|caracteriza-se por|caracterizam-se por|significa|representa|representam|trata-se de";
const RE_DEF = new RegExp(
  `^(?:(?:o|a|os|as|um|uma)\\s+)?(.{3,60}?)\\s+(${VERBOS_DEF})\\s+(.{20,})$`,
  "iu",
);
const RE_DEF_INVERTIDA =
  /^(?:entende-se por|denomina-se|chama-se|considera-se|define-se)\s+(.{3,60}?),?\s+((?:o|a|os|as|um|uma)\s+.{20,})$/iu;
// "o TCP é orientado à conexão" descreve uma característica, não define
const CARACTERISTICA =
  /^\p{L}+(ado|ada|ados|adas|ido|ida|idos|idas|ivo|iva|ivos|ivas|ável|ível|áveis|íveis|ente|entes|ante|antes)(\s|$)/iu;
const RE_DEF_DOIS_PONTOS = /^([A-ZÀ-Ú][^:]{2,50}):\s+(.{20,})$/u;
// "Atenção: …", "Obs.: …" são rótulos de aviso, não termos definidos
const ROTULO_AVISO =
  /^(atenção|cuidado|obs\.?|observação|nota|importante|dica|lembre-se|não confunda)$/iu;
// "é importante", "é fundamental"… são juízos, não definições
const AVALIATIVO =
  /^(muito |bastante |extremamente |mais |menos )?(importante|fundamental|necessári|essencial|possível|comum|difícil|fácil|precis|interessante|recomendável|obrigatóri|vedad|proibid|permitid)/iu;

export function extrairDefinicoes(lista: Frase[]): Definicao[] {
  const vistos = new Set<string>();
  const saida: Definicao[] = [];
  for (const f of lista) {
    const t = semPontoFinal(f.texto);
    let termo: string | undefined;
    let verbo = "é";
    let definicao: string | undefined;
    let m = t.match(RE_DEF_INVERTIDA);
    if (m) [termo, definicao] = [m[1], m[2]];
    else if ((m = t.match(RE_DEF_DOIS_PONTOS))) [termo, definicao] = [m[1], m[2]];
    else if ((m = t.match(RE_DEF))) [termo, verbo, definicao] = [m[1], m[2].toLowerCase(), m[3]];
    if (!termo || !definicao || !termoValido(termo) || AVALIATIVO.test(definicao)) continue;
    if (ROTULO_AVISO.test(termo.trim())) continue;
    if (
      /^(:|que|quando|porque|se|como|onde)(\s|$)/iu.test(definicao) ||
      CARACTERISTICA.test(definicao)
    )
      continue; // "o resultado é que…" não define nada
    if (definicao.split(",").length >= 3 && definicao.length < 90) continue; // é uma lista, não uma definição
    const chave = semAcento(termo);
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    saida.push({ termo: termo.trim(), verbo, definicao: encurtar(definicao, 150), frase: f });
  }
  return saida;
}

export interface Lista {
  cabecalho: string;
  itens: string[];
  frase?: Frase;
}

const RE_ENUM =
  /^(.{5,90}?)(?::|\s+(?:são|incluem|compreendem|abrangem|envolvem|podem ser|dividem-se em|classificam-se em|destacam-se))\s+(.+)$/iu;
const RE_MARCADOR = /^\s*(?:[-•▪●◦*–]|\(?[a-z]\)|[IVX]{1,4}\s*[-–.)]|\d{1,2}[.)])\s+(.+)$/u;

function limparCabecalho(s: string) {
  return semPontoFinal(s)
    .replace(
      /\s+(são|incluem|compreendem|abrangem|envolvem|podem ser|dividem-se em|classificam-se em|destacam-se)$/iu,
      "",
    )
    .replace(/^(os|as|o|a)\s+/i, "");
}

function limparItem(s: string) {
  return semPontoFinal(
    s
      .split(/\s[–—-]\s|:/)[0]
      .replace(/^(o|a|os|as|um|uma)\s+/i, "")
      .trim(),
  );
}

function itemValido(s: string) {
  return s.length >= 3 && s.length <= 60 && s.split(/\s+/).length <= 7 && /\p{L}{3}/u.test(s);
}

export function extrairListas(texto: string, lista: Frase[]): Lista[] {
  const saida: Lista[] = [];
  // listas na própria frase: "Os tipos de X são: A, B, C e D."
  for (const f of lista) {
    const m = semPontoFinal(f.texto).match(RE_ENUM);
    if (!m) continue;
    const partes = m[2].split(/\s*[,;]\s*/);
    const ultima = partes.pop()!.split(/\s+(?:e|ou)\s+/);
    const itens = [...partes, ...ultima].map(limparItem).filter(itemValido);
    if (itens.length >= 3 && itens.length <= 8 && itens.length === partes.length + ultima.length) {
      saida.push({ cabecalho: encurtar(limparCabecalho(m[1]), 90), itens, frase: f });
    }
  }
  // listas com marcadores: linha terminada em ":" seguida de 3+ itens
  const linhas = texto.split("\n");
  for (let i = 0; i < linhas.length; i++) {
    const cab = linhas[i].trim();
    if (!cab.endsWith(":") || cab.length > 120 || cab.length < 8) continue;
    const itens: string[] = [];
    for (let j = i + 1; j < linhas.length; j++) {
      const m = linhas[j].match(RE_MARCADOR);
      if (!m) break;
      const item = limparItem(m[1]);
      if (itemValido(item)) itens.push(item);
    }
    if (itens.length >= 3)
      saida.push({ cabecalho: encurtar(limparCabecalho(cab), 90), itens: itens.slice(0, 10) });
  }
  return saida;
}

/* ---------- alterações para afirmações falsas ---------- */

const ANTONIMOS: [string, string][] = [
  ["sempre", "nunca"],
  ["obrigatório", "facultativo"],
  ["obrigatória", "facultativa"],
  ["obrigatórios", "facultativos"],
  ["permite", "proíbe"],
  ["permitido", "proibido"],
  ["permitida", "proibida"],
  ["maior", "menor"],
  ["aumenta", "diminui"],
  ["superior", "inferior"],
  ["máximo", "mínimo"],
  ["máxima", "mínima"],
  ["antes", "depois"],
  ["interno", "externo"],
  ["interna", "externa"],
  ["público", "privado"],
  ["pública", "privada"],
  ["direta", "indireta"],
  ["direto", "indireto"],
  ["absoluta", "relativa"],
  ["absoluto", "relativo"],
  ["vinculado", "discricionário"],
  ["vinculada", "discricionária"],
  ["ativo", "passivo"],
  ["positivo", "negativo"],
  ["primeira", "última"],
  ["primeiro", "último"],
  ["inicial", "final"],
  ["síncrona", "assíncrona"],
  ["síncrono", "assíncrono"],
  ["centralizada", "descentralizada"],
  ["centralizado", "descentralizado"],
  ["físico", "lógico"],
  ["física", "lógica"],
  ["entrada", "saída"],
  ["alta", "baixa"],
  ["alto", "baixo"],
  ["simples", "complexo"],
  ["estática", "dinâmica"],
  ["estático", "dinâmico"],
  ["temporário", "permanente"],
  ["temporária", "permanente"],
  ["vertical", "horizontal"],
  ["ascendente", "descendente"],
  ["crescente", "decrescente"],
  ["independente", "dependente"],
  ["explícita", "implícita"],
  ["explícito", "implícito"],
  ["exclusivo", "compartilhado"],
  ["exclusiva", "compartilhada"],
  ["válido", "inválido"],
  ["válida", "inválida"],
  ["possível", "impossível"],
];
const MAPA_ANTONIMOS = new Map<string, string>();
for (const [a, b] of ANTONIMOS) {
  MAPA_ANTONIMOS.set(a, b);
  if (!MAPA_ANTONIMOS.has(b)) MAPA_ANTONIMOS.set(b, a);
}
const RE_ANTONIMOS = new RegExp(
  `(^|[^\\p{L}])(${[...MAPA_ANTONIMOS.keys()].map(escapar).join("|")})(?=[^\\p{L}]|$)`,
  "iu",
);
const RE_NEGAVEL =
  /(^|\s)(é|são|pode|podem|deve|devem|possui|possuem|exige|exigem|permite|permitem)(?=\s)/u;

function casar(modelo: string, palavra: string) {
  return modelo.charAt(0) === modelo.charAt(0).toUpperCase() ? maiuscula(palavra) : palavra;
}

/** Torna a frase falsa trocando uma palavra por antônimo, invertendo uma negação ou mudando um número. */
export function falsificar(
  frase: string,
  semente: number,
): { texto: string; mudanca: string } | null {
  const a = frase.match(RE_ANTONIMOS);
  if (a) {
    const novo = casar(a[2], MAPA_ANTONIMOS.get(a[2].toLowerCase())!);
    return {
      texto: frase.replace(RE_ANTONIMOS, `$1${novo}`),
      mudanca: `"${a[2]}" foi trocado por "${novo}"`,
    };
  }
  const neg = frase.match(
    /(^|\s)não\s+(é|são|pode|podem|deve|devem|possui|possuem|exige|exigem|permite|permitem)(?=\s)/u,
  );
  if (neg)
    return {
      texto: frase.replace(neg[0], `${neg[1]}${neg[2]}`),
      mudanca: `a negação "não ${neg[2]}" foi retirada`,
    };
  const n = frase.match(
    /(^|[^\d.,])(\d{1,3})(?=\s*(%|por cento|dias?|horas?|anos?|meses|minutos?|vezes|bits?|bytes?|camadas|etapas|fases|níveis))/iu,
  );
  if (n) {
    const valor = Number(n[2]);
    const outro = numerosProximos(valor, n[3] ?? "", semente)[0];
    if (outro !== undefined)
      return {
        texto: frase.replace(n[0], `${n[1]}${outro}`),
        mudanca: `o valor ${valor} foi trocado por ${outro}`,
      };
  }
  const v = frase.match(RE_NEGAVEL);
  if (v)
    return {
      texto: frase.replace(v[0], `${v[1]}não ${v[2]}`),
      mudanca: `foi acrescentada a negação "não ${v[2]}"`,
    };
  return null;
}

/* ---------- números ---------- */

const PRAZOS_COMUNS = [1, 2, 3, 5, 7, 10, 12, 15, 20, 24, 30, 45, 48, 60, 72, 90, 120, 180, 360];
const RE_NUMERO =
  /(^|[^\d.,/])(\d{1,3}(?:,\d+)?)(\s*(?:%|por cento|dias? úteis|dias?|horas?|anos?|meses|mês|minutos?|segundos?|vezes|bits?|bytes?|KB|MB|GB|TB|camadas|etapas|fases|níveis|membros|anos de idade))(?=[^\p{L}]|$)/iu;
const RE_ANO = /(^|[^\d])(1[6-9]\d\d|20[0-4]\d)(?=[^\d]|$)/u;

function numerosProximos(n: number, unidade: string, semente: number): number[] {
  const inteiro = Number.isInteger(n);
  const cand = new Set<number>();
  const passo = n >= 20 ? 10 : n >= 10 ? 5 : 1;
  for (const x of [n * 2, n / 2, n + passo, n - passo, n * 3, n + 2 * passo, n * 1.5]) {
    const v = inteiro ? Math.round(x) : Math.round(x * 10) / 10;
    if (v > 0 && v !== n && !(/%|por cento/i.test(unidade) && v > 100)) cand.add(v);
  }
  if (/dia|hora|m[eê]s|ano/i.test(unidade)) {
    PRAZOS_COMUNS.filter((p) => p !== n && p / n < 4 && n / p < 4).forEach((p) => cand.add(p));
  }
  // os mais próximos do valor real (em proporção) são os distratores mais plausíveis
  return embaralhar([...cand], semente)
    .sort((a, b) => Math.abs(Math.log(a / n)) - Math.abs(Math.log(b / n)))
    .slice(0, 3);
}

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
function termosParecidos(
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

/** Palavras-chave que funcionam como substantivo: aparecem no texto depois de um artigo ou contração. */
function substantivos(texto: string, chaves: string[]) {
  return chaves.filter((c) =>
    new RegExp(
      `(^|[^\\p{L}])(o|a|os|as|um|uma|do|da|dos|das|no|na|nos|nas|ao|à|pelo|pela)\\s+${escapar(c)}(?=[^\\p{L}]|$)`,
      "iu",
    ).test(texto),
  );
}

/* ---------- 2. candidatas ---------- */

function questao(
  tipo: TipoQuestao,
  enunciado: string,
  alternativas: string[],
  correta: number,
  explicacao: string,
): Questao {
  return { tipo, nivel: NIVEL[tipo], enunciado, alternativas, correta, explicacao };
}

function alternativasDistintas(alts: string[]) {
  return (
    alts.every((a) => a.trim()) &&
    new Set(alts.map((a) => semAcento(a).trim())).size === alts.length
  );
}

function candidatasDefinicao(defs: Definicao[], chaves: string[], semente: number): Candidata[] {
  const saida: Candidata[] = [];
  defs.forEach((d, k) => {
    const outras = defs.filter((o) => o !== d);
    // "Segundo o material, X é:" — distratores: definições de outros conceitos do mesmo texto
    if (outras.length >= 3) {
      const distratores = embaralhar(outras, semente + k)
        .slice(0, 3)
        .map((o) => o.definicao);
      const alts = [d.definicao, ...distratores].map((x) => maiuscula(semPontoFinal(x)));
      if (alternativasDistintas(alts)) {
        saida.push({
          questao: questao(
            "definicao",
            `Segundo o material, ${d.termo} ${d.verbo}:`,
            alts,
            0,
            trecho(d.frase),
          ),
          frases: [d.frase.i],
          secao: d.frase.secao,
          pontos: d.frase.pontos + 1,
        });
      }
    }
    // "A descrição abaixo corresponde a qual conceito?" — distratores: outros conceitos
    const mascarada = d.definicao.replace(new RegExp(regexPalavra(d.termo).source, "giu"), "$1[…]");
    const termosOutros = [...outras.map((o) => o.termo), ...chaves.map(maiuscula)];
    const conceitos = new Set(outras.map((o) => semAcento(o.termo)));
    const distratores = termosParecidos(d.termo, termosOutros, 3, semente + k * 3, conceitos);
    if (distratores.length === 3) {
      const alts = [d.termo, ...distratores].map(maiuscula);
      if (alternativasDistintas(alts)) {
        saida.push({
          questao: questao(
            "conceito",
            `Segundo o material, a descrição abaixo corresponde a qual conceito?\n\n"${maiuscula(semPontoFinal(mascarada))}"`,
            alts,
            0,
            trecho(d.frase),
          ),
          frases: [d.frase.i],
          secao: d.frase.secao,
          pontos: d.frase.pontos + 0.5,
        });
      }
    }
  });
  return saida;
}

/**
 * Intruso com a mesma "cara" dos itens, para não ser óbvio:
 * lista de siglas → outra sigla do texto; itens "Falha por…/Falha de…" → "Falha de <outro conceito>";
 * senão, item de outra lista ou outro conceito definido no material.
 */
function intrusoParecido(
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

function candidatasExceto(
  listas: Lista[],
  texto: string,
  defs: Definicao[],
  nomes: string[],
  semente: number,
): Candidata[] {
  const saida: Candidata[] = [];
  listas.forEach((l, k) => {
    const intruso = intrusoParecido(l, texto, listas, defs, nomes, semente + k);
    if (!intruso) return;
    const itens = embaralhar(l.itens, semente + k).slice(0, 3);
    const alts = [intruso, ...itens].map(maiuscula);
    if (!alternativasDistintas(alts)) return;
    saida.push({
      questao: questao(
        "exceto",
        `De acordo com o material, são ${l.cabecalho} os itens abaixo, EXCETO:`,
        alts,
        0,
        `Os itens citados no material são: ${l.itens.join("; ")}. "${maiuscula(intruso)}" não faz parte dessa lista.`,
      ),
      frases: l.frase ? [l.frase.i] : [],
      secao: l.frase?.secao,
      pontos: 2 + l.itens.length / 4,
    });
  });
  return saida;
}

function candidatasNumericas(lista: Frase[], semente: number): Candidata[] {
  const saida: Candidata[] = [];
  for (const f of lista) {
    let m = f.texto.match(RE_NUMERO);
    let valor: number;
    let opcoes: string[];
    if (m) {
      valor = Number(m[2].replace(",", "."));
      const vizinhos = numerosProximos(valor, m[3], semente + f.i);
      if (vizinhos.length < 3) continue;
      opcoes = [valor, ...vizinhos].map((v) => String(v).replace(".", ","));
    } else if ((m = f.texto.match(RE_ANO))) {
      valor = Number(m[2]);
      const anoAtual = new Date().getFullYear();
      const vizinhos = embaralhar(
        [-10, -5, -3, -1, 1, 3, 5, 10].map((d) => valor + d).filter((a) => a <= anoAtual),
        semente + f.i,
      ).slice(0, 3);
      if (vizinhos.length < 3) continue;
      opcoes = [valor, ...vizinhos].map(String);
    } else continue;
    const lacuna = f.texto.replace(m[0], `${m[1]}_____${m[3] ?? ""}`);
    saida.push({
      questao: questao(
        "numerica",
        `Segundo o material, qual valor completa corretamente o trecho?\n\n"${lacuna}"`,
        opcoes,
        0,
        trecho(f),
      ),
      frases: [f.i],
      secao: f.secao,
      pontos: f.pontos + 0.5,
    });
  }
  return saida;
}

function candidatasCertoErrado(lista: Frase[], semente: number): Candidata[] {
  const saida: Candidata[] = [];
  const boas = [...lista]
    .filter((f) => f.texto.length <= 220)
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, 80);
  const enunciado = (item: string) =>
    `Julgue o item a seguir, de acordo com o material.\n\n${item}`;
  boas.forEach((f, k) => {
    const falsa = falsificar(f.texto, semente + k);
    if (!falsa) return; // só frases "alteráveis", para que a forma da frase não entregue a resposta
    const certo = questao(
      "certo-errado",
      enunciado(f.texto),
      ["Certo", "Errado"],
      0,
      `Certo. ${trecho(f)}`,
    );
    const errado = questao(
      "certo-errado",
      enunciado(falsa.texto),
      ["Certo", "Errado"],
      1,
      `Errado: ${falsa.mudanca}. ${trecho(f)}`,
    );
    saida.push({
      questao: certo,
      variantes: [certo, errado],
      frases: [f.i],
      secao: f.secao,
      pontos: f.pontos,
    });
  });
  return saida;
}

const COMBINACOES = [
  "Apenas I",
  "Apenas II",
  "Apenas III",
  "Apenas I e II",
  "Apenas I e III",
  "Apenas II e III",
  "I, II e III",
];
const PADROES = [
  [true, false, true],
  [true, true, false],
  [false, true, true],
  [true, false, false],
  [false, true, false],
  [false, false, true],
  [true, true, true],
];

function rotuloCombinacao(v: boolean[]) {
  const r = ["I", "II", "III"].filter((_, i) => v[i]);
  return r.length === 3 ? "I, II e III" : `Apenas ${r.length === 1 ? r[0] : `${r[0]} e ${r[1]}`}`;
}

function candidatasAfirmativas(lista: Frase[], semente: number): Candidata[] {
  const saida: Candidata[] = [];
  const porSecao = new Map<string, Frase[]>();
  for (const f of lista) {
    if (f.texto.length > 200) continue;
    const k = f.secao ?? "";
    porSecao.set(k, [...(porSecao.get(k) ?? []), f]);
  }
  let n = 0;
  for (const [secao, frasesSecao] of porSecao) {
    const ordenadas = [...frasesSecao].sort((a, b) => b.pontos - a.pontos);
    for (let g = 0; g + 3 <= Math.min(ordenadas.length, 12); g += 3) {
      const grupo = ordenadas.slice(g, g + 3).sort((a, b) => a.i - b.i);
      const padrao = PADROES[(semente + n++) % PADROES.length];
      const falsas = grupo.map((f, i) => (padrao[i] ? null : falsificar(f.texto, semente + f.i)));
      if (padrao.some((v, i) => !v && !falsas[i])) continue;
      const textos = grupo.map((f, i) => (padrao[i] ? f.texto : falsas[i]!.texto));
      const correta = rotuloCombinacao(padrao);
      // distratores: combinações "vizinhas" (diferem em uma afirmativa) primeiro
      const distancia = (c: string) =>
        PADROES.find((p) => rotuloCombinacao(p) === c)!.filter((v, i) => v !== padrao[i]).length;
      const outras = embaralhar(
        COMBINACOES.filter((c) => c !== correta),
        semente + n,
      )
        .sort((a, b) => distancia(a) - distancia(b))
        .slice(0, 3);
      const alts = COMBINACOES.filter((c) => c === correta || outras.includes(c)); // ordem canônica, como nas bancas
      const tema = secao ? ` sobre "${secao}"` : "";
      saida.push({
        questao: questao(
          "afirmativas",
          `Considere as afirmativas a seguir${tema}, de acordo com o material.\n\nI. ${textos[0]}\nII. ${textos[1]}\nIII. ${textos[2]}\n\nEstá(ão) correta(s):`,
          alts,
          alts.indexOf(correta),
          ["I", "II", "III"]
            .map((r, i) =>
              padrao[i]
                ? `${r}: correta.`
                : `${r}: errada, ${falsas[i]!.mudanca} (original: "${grupo[i].texto}").`,
            )
            .join(" "),
        ),
        frases: grupo.map((f) => f.i),
        secao: secao || undefined,
        pontos: grupo.reduce((t, f) => t + f.pontos, 0) / 3 + 0.5,
      });
    }
  }
  return saida;
}

/** Lacuna só em substantivos (conceitos), com distratores do mesmo tipo; conceitos definidos têm prioridade. */
function candidatasLacuna(
  lista: Frase[],
  chaves: string[],
  semente: number,
  conceitos: Set<string>,
): Candidata[] {
  const saida: Candidata[] = [];
  const usados = new Set<string>();
  for (const termo of chaves) {
    if (usados.has(semAcento(termo))) continue;
    // não corta palavras compostas ("cliente-servidor")
    const re = new RegExp(`(^|[^\\p{L}-])(${escapar(termo)})(?=[^\\p{L}-]|$)`, "iu");
    const f = [...lista].filter((x) => re.test(x.texto)).sort((a, b) => b.pontos - a.pontos)[0];
    if (!f) continue;
    const original = f.texto.match(re)![2];
    // distrator que aparece na própria frase confunde (pode caber em outro ponto dela)
    const foraDaFrase = chaves.filter((c) => !regexPalavra(c).test(f.texto));
    const distratores = termosParecidos(original, foraDaFrase, 3, semente + f.i, conceitos);
    if (distratores.length < 3) continue;
    usados.add(semAcento(termo));
    saida.push({
      questao: questao(
        "lacuna",
        `Complete a lacuna de acordo com o material:\n\n"${f.texto.replace(re, "$1_____")}"`,
        [original, ...distratores],
        0,
        trecho(f),
      ),
      frases: [f.i],
      secao: f.secao,
      pontos: f.pontos,
    });
  }
  return saida;
}

/* ---------- 3. montagem ---------- */

/** Coloca a correta na posição pedida, mantendo a ordem relativa das demais. */
function moverCorreta(q: Questao, posicao: number): Questao {
  const certa = q.alternativas[q.correta];
  const resto = q.alternativas.filter((_, i) => i !== q.correta);
  resto.splice(posicao, 0, certa);
  return { ...q, alternativas: resto, correta: posicao };
}

export function gerarQuestoesLocal(
  textoBruto: string,
  quantidade = 10,
  modo: Modo = "universitario",
): Questao[] {
  const texto = normalizarTexto(textoBruto);
  const semente = hash(texto);
  const chaves = palavrasChave(texto, 60);
  if (chaves.length < 4) return [];
  const lista = extrairFrases(texto, new Set(chaves.map(semAcento)));
  const defs = extrairDefinicoes(lista);
  const nomes = substantivos(texto, chaves);
  const conceitos = new Set(defs.map((d) => semAcento(d.termo)));

  const pools = new Map<TipoQuestao, Candidata[]>();
  const add = (tipo: TipoQuestao, c: Candidata[]) =>
    pools.set(tipo, [...(pools.get(tipo) ?? []), ...c]);
  for (const c of candidatasDefinicao(defs, nomes, semente)) add(c.questao.tipo!, [c]);
  // siglas intrusas vêm só das frases (títulos em maiúsculas dariam falsas siglas)
  add(
    "exceto",
    candidatasExceto(
      extrairListas(texto, lista),
      lista.map((f) => f.texto).join(" "),
      defs,
      nomes,
      semente,
    ),
  );
  add("numerica", candidatasNumericas(lista, semente));
  add("certo-errado", candidatasCertoErrado(lista, semente));
  add("afirmativas", candidatasAfirmativas(lista, semente));
  add("lacuna", candidatasLacuna(lista, nomes, semente, conceitos));

  // rodízio ponderado entre os tipos; em cada vez, a melhor candidata da seção menos usada
  const roda = MISTURA[modo].flatMap(([t, peso]) => Array<TipoQuestao>(peso).fill(t));
  const ordemRoda = embaralhar(roda, semente);
  const frasesUsadas = new Set<number>();
  const usoSecao = new Map<string, number>();
  const escolhidas: Candidata[] = [];
  let semProgresso = 0;
  for (let r = 0; escolhidas.length < quantidade && semProgresso < ordemRoda.length; r++) {
    const pool = pools.get(ordemRoda[r % ordemRoda.length]) ?? [];
    const livres = pool.filter((c) => !c.frases.some((i) => frasesUsadas.has(i)));
    if (!livres.length) {
      semProgresso++;
      continue;
    }
    const melhor = livres.sort(
      (a, b) =>
        (usoSecao.get(a.secao ?? "") ?? 0) - (usoSecao.get(b.secao ?? "") ?? 0) ||
        b.pontos - a.pontos,
    )[0];
    pool.splice(pool.indexOf(melhor), 1);
    melhor.frases.forEach((i) => frasesUsadas.add(i));
    usoSecao.set(melhor.secao ?? "", (usoSecao.get(melhor.secao ?? "") ?? 0) + 1);
    escolhidas.push(melhor);
    semProgresso = 0;
  }

  // certo/errado: metade verdadeira, metade falsa (em ordem sorteada)
  const juizos = escolhidas.filter((c) => c.variantes);
  const verdades = embaralhar(
    juizos.map((_, i) => i % 2 === 0),
    semente + 2,
  );
  juizos.forEach((c, i) => (c.questao = c.variantes![verdades[i] ? 0 : 1]));

  // ordem do material; correta distribuída de forma equilibrada entre A, B, C e D.
  // Certo/errado e afirmativas não são movidas, e o equilíbrio é contado à parte
  // para cada número de alternativas (senão as outras entortam a distribuição).
  const ordenadas = escolhidas.sort((a, b) => (a.frases[0] ?? 1e9) - (b.frases[0] ?? 1e9));
  const movel = (q: Questao) => q.tipo !== "certo-errado" && q.tipo !== "afirmativas";
  const posicoes = new Map<number, number[]>();
  for (const c of ordenadas) {
    const n = c.questao.alternativas.length;
    if (!movel(c.questao) || posicoes.has(n)) continue;
    const total = ordenadas.filter(
      (o) => movel(o.questao) && o.questao.alternativas.length === n,
    ).length;
    posicoes.set(
      n,
      embaralhar(
        Array.from({ length: total }, (_, i) => i % n),
        semente + n - 3,
      ),
    );
  }
  return ordenadas.map((c) =>
    movel(c.questao)
      ? moverCorreta(c.questao, posicoes.get(c.questao.alternativas.length)!.shift()!)
      : c.questao,
  );
}
