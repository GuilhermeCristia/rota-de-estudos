/*
 * Leitura básica do texto do material: normalização, palavras-chave por frequência,
 * frases e títulos de seção.
 */

export const STOPWORDS = new Set(
  (
    "a o e é de da do das dos em no na nos nas um uma uns umas para por pelo pela pelos pelas com sem que se " +
    "ao aos à às ou como mais menos muito muita muitos muitas seu sua seus suas ele ela eles elas isso isto " +
    "este esta estes estas esse essa esses essas aquele aquela também já não sim ser são foi foram será " +
    "sobre entre quando onde qual quais quem cada todo toda todos todas outro outra outros outras mesmo " +
    "pode podem deve devem há ter tem têm sendo seja sejam está estão estar após antes até desde " +
    "lhe lhes nos nós vos meu minha nosso nossa the and of to in for is are on with by from this that " +
    "além assim então porém pois porque caso forma modo parte partir através apenas ainda bem vez vezes " +
    "deste desta neste nesta disso nisso dele dela página capítulo figura tabela exemplo"
  ).split(/\s+/),
);

export function normalizarTexto(texto: string) {
  return texto
    .replace(/\r/g, "")
    .replace(/-\n(?=[a-zà-ú])/g, "") // hifenização no fim da linha
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function semAcento(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function palavrasChave(texto: string, limite = 40): string[] {
  const contagem = new Map<string, { n: number; formas: Map<string, number> }>();
  const palavras = texto.match(/[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ-]{3,}/g) ?? [];
  for (const p of palavras) {
    const chave = semAcento(p);
    if (STOPWORDS.has(chave) || STOPWORDS.has(p.toLowerCase())) continue;
    const item = contagem.get(chave) ?? { n: 0, formas: new Map() };
    item.n++;
    item.formas.set(p, (item.formas.get(p) ?? 0) + 1);
    contagem.set(chave, item);
  }
  return [...contagem.values()]
    .filter((i) => i.n >= 2)
    .sort((a, b) => b.n - a.n)
    .slice(0, limite)
    .map((i) => {
      // prefere a forma minúscula mais comum, a menos que seja sempre maiúscula (sigla/nome próprio)
      const formas = [...i.formas.entries()].sort((a, b) => b[1] - a[1]);
      const minuscula = formas.find(([f]) => f === f.toLowerCase());
      return (minuscula ?? formas[0])[0];
    });
}

export function frases(texto: string): string[] {
  return texto
    .split("\n")
    .filter((l) => detectarTitulo(l) === null)
    .join("\n")
    .replace(/\n+/g, " ")
    .split(/(?<=[.!?;])\s+(?=[A-ZÀ-Ú0-9"“(])/)
    .map((f) => f.trim())
    .filter((f) => f.length >= 40 && f.length <= 260 && /[a-zà-ú]/.test(f));
}

export function encurtar(texto: string, max = 90) {
  const t = texto.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max);
  return corte.slice(0, Math.max(corte.lastIndexOf(" "), 40)) + "…";
}

export function pontuarFrase(frase: string, chaves: Set<string>) {
  const palavras = frase.match(/[A-Za-zÀ-ÖØ-öø-ÿ-]{4,}/g) ?? [];
  let pontos = 0;
  for (const p of palavras) if (chaves.has(semAcento(p))) pontos++;
  return pontos / Math.sqrt(palavras.length || 1);
}

export function detectarTitulo(linha: string): number | null {
  const l = linha.trim();
  if (l.length < 3 || l.length > 90) return null;
  if (/[.,;:]$/.test(l) && !/^(art\.?|artigo)\s/i.test(l)) return null;
  const numerado = l.match(/^(\d+(?:\.\d+){0,3})[.)]?\s+[A-ZÀ-Úa-zà-ú]/);
  if (numerado) return Math.min(numerado[1].split(".").length, 3);
  if (/^(T[ÍI]TULO|CAP[ÍI]TULO|PARTE|UNIDADE|M[ÓO]DULO)\b/i.test(l)) return 1;
  if (/^(SE[ÇC][ÃA]O|Se[çc][ãa]o|AULA|Aula|TEMA|Tema)\b/.test(l)) return 2;
  const letras = l.replace(/[^A-Za-zÀ-ú]/g, "");
  if (letras.length >= 4 && letras === letras.toUpperCase() && l.split(" ").length <= 10) return 1;
  return null;
}

/**
 * Título sem número nem maiúsculas: linha curta, sem pontuação final e sozinha entre linhas
 * em branco. Em PDF as linhas quebradas não têm linha em branco entre si, então não caem aqui.
 */
export function tituloIsolado(linhas: string[], i: number) {
  const l = linhas[i].trim();
  if (i > 0 && linhas[i - 1].trim()) return false;
  if (i + 1 >= linhas.length || linhas[i + 1].trim()) return false;
  if (l.length < 3 || l.length > 70 || l.split(" ").length > 8) return false;
  return /^\p{Lu}/u.test(l) && !/[.,;:!?]$/.test(l) && !/\s(é|são|foi|foram)\s/iu.test(l);
}

export function escapar(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function maiuscula(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function semPontoFinal(s: string) {
  return s.replace(/[\s.;:]+$/, "");
}

/** Tira o termo do texto (troca por "…"), para uma definição não entregar a resposta. */
export function mascararTermo(texto: string, termo: string) {
  return texto.replace(new RegExp(`(^|[^\\p{L}])${escapar(termo)}(?=[^\\p{L}]|$)`, "giu"), "$1…");
}
