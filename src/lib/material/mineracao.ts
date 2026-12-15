import {
  detectarTitulo,
  encurtar,
  escapar,
  frases,
  pontuarFrase,
  semAcento,
  STOPWORDS,
  tituloIsolado,
  semPontoFinal,
} from "./texto";

/** Frase do material, com a seção (título) em que aparece, a posição e a relevância. */
export interface Frase {
  texto: string;
  secao?: string;
  i: number;
  pontos: number;
}

/* ---------- 1. mineração: frases por seção, definições, listas e substantivos ---------- */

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

/** Palavras-chave que funcionam como substantivo: aparecem no texto depois de um artigo ou contração. */
export function substantivos(texto: string, chaves: string[]) {
  return chaves.filter((c) =>
    new RegExp(
      `(^|[^\\p{L}])(o|a|os|as|um|uma|do|da|dos|das|no|na|nos|nas|ao|à|pelo|pela)\\s+${escapar(c)}(?=[^\\p{L}]|$)`,
      "iu",
    ).test(texto),
  );
}
