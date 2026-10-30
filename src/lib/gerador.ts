import type { NoMapa, Questao } from "./tipos";

/*
 * Geração "local" (sem IA) de mapa mental e questionário a partir do texto de um PDF.
 * Usa títulos/numeração do documento e frequência de termos.
 */

const STOPWORDS = new Set(
  (
    "a o e é de da do das dos em no na nos nas um uma uns umas para por pelo pela pelos pelas com sem que se " +
    "ao aos à às ou como mais menos muito muita muitos muitas seu sua seus suas ele ela eles elas isso isto " +
    "este esta estes estas esse essa esses essas aquele aquela também já não sim ser são foi foram será " +
    "sobre entre quando onde qual quais quem cada todo toda todos todas outro outra outros outras mesmo " +
    "pode podem deve devem há ter tem têm sendo seja sejam está estão estar após antes até desde " +
    "lhe lhes nos nós vos meu minha nosso nossa the and of to in for is are on with by from this that " +
    "além assim então porém pois porque caso forma modo parte partir através apenas ainda bem vez vezes " +
    "deste desta neste nesta disso nisso dele dela página capítulo figura tabela exemplo"
  ).split(/\s+/)
);

export function normalizarTexto(texto: string) {
  return texto
    .replace(/\r/g, "")
    .replace(/-\n(?=[a-zà-ú])/g, "") // hifenização no fim da linha
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function semAcento(s: string) {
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

function encurtar(texto: string, max = 90) {
  const t = texto.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max);
  return corte.slice(0, Math.max(corte.lastIndexOf(" "), 40)) + "…";
}

function pontuarFrase(frase: string, chaves: Set<string>) {
  const palavras = frase.match(/[A-Za-zÀ-ÖØ-öø-ÿ-]{4,}/g) ?? [];
  let pontos = 0;
  for (const p of palavras) if (chaves.has(semAcento(p))) pontos++;
  return pontos / Math.sqrt(palavras.length || 1);
}

function melhoresFrases(texto: string, chaves: Set<string>, n: number) {
  return frases(texto)
    .map((f, i) => ({ f, i, p: pontuarFrase(f, chaves) }))
    .sort((a, b) => b.p - a.p)
    .slice(0, n)
    .sort((a, b) => a.i - b.i)
    .map((x) => encurtar(x.f));
}

interface Secao {
  titulo: string;
  nivel: number;
  corpo: string[];
}

function detectarTitulo(linha: string): number | null {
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

export function gerarMapaLocal(textoBruto: string, titulo: string): NoMapa {
  const texto = normalizarTexto(textoBruto);
  const chavesLista = palavrasChave(texto, 60);
  const chaves = new Set(chavesLista.map(semAcento));
  const linhas = texto.split("\n");

  const secoes: Secao[] = [];
  let atual: Secao | null = null;
  for (const linha of linhas) {
    const nivel = detectarTitulo(linha);
    if (nivel !== null) {
      atual = { titulo: encurtar(linha, 70), nivel, corpo: [] };
      secoes.push(atual);
    } else if (atual) {
      atual.corpo.push(linha);
    }
  }

  const uteis = secoes.filter((s, i, arr) => arr.findIndex((o) => o.titulo === s.titulo) === i);

  if (uteis.length >= 3) {
    const nivelTopo = Math.min(...uteis.map((s) => s.nivel));
    const raiz: NoMapa = { texto: titulo, filhos: [] };
    let ramo: NoMapa | null = null;
    for (const s of uteis) {
      const corpo = s.corpo.join("\n");
      const ideias = melhoresFrases(corpo, chaves, 2).map((t) => ({ texto: t }));
      if (s.nivel === nivelTopo || !ramo) {
        if ((raiz.filhos?.length ?? 0) >= 10) break;
        ramo = { texto: s.titulo, filhos: ideias };
        raiz.filhos!.push(ramo);
      } else if ((ramo.filhos?.length ?? 0) < 6) {
        ramo.filhos!.push({ texto: s.titulo, filhos: ideias.slice(0, 1) });
      }
    }
    const comConteudo = raiz.filhos!.filter((f) => (f.filhos?.length ?? 0) > 0);
    if (comConteudo.length >= 3) raiz.filhos = comConteudo;
    return raiz;
  }

  // Sem títulos claros: organiza pelos termos mais frequentes.
  const todasFrases = frases(texto);
  const usadas = new Set<string>();
  const ramos: NoMapa[] = [];
  for (const termo of chavesLista) {
    if (ramos.length >= 7) break;
    const re = new RegExp(`(^|[^\\p{L}])${escapar(termo)}([^\\p{L}]|$)`, "iu");
    const relacionadas = todasFrases.filter((f) => re.test(f) && !usadas.has(f)).slice(0, 3);
    if (relacionadas.length === 0) continue;
    relacionadas.forEach((f) => usadas.add(f));
    ramos.push({
      texto: termo.charAt(0).toUpperCase() + termo.slice(1),
      filhos: relacionadas.map((f) => ({ texto: encurtar(f) })),
    });
  }
  return { texto: titulo, filhos: ramos };
}

function escapar(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function embaralhar<T>(lista: T[], semente: number): T[] {
  const a = [...lista];
  let s = semente || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function gerarQuestoesLocal(textoBruto: string, quantidade = 10): Questao[] {
  const texto = normalizarTexto(textoBruto);
  const chaves = palavrasChave(texto, 50);
  if (chaves.length < 4) return [];
  const lista = frases(texto);
  const questoes: Questao[] = [];
  const respostasUsadas = new Set<string>();
  const frasesUsadas = new Set<number>();

  for (const termo of chaves) {
    if (questoes.length >= quantidade) break;
    if (respostasUsadas.has(semAcento(termo))) continue;
    const re = new RegExp(`(^|[^\\p{L}])(${escapar(termo)})(?=[^\\p{L}]|$)`, "iu");
    const idx = lista.findIndex((f, i) => !frasesUsadas.has(i) && re.test(f));
    if (idx === -1) continue;
    const frase = lista[idx];
    const original = frase.match(re)![2];

    const radical = (x: string) => semAcento(x).slice(0, 6);
    const distratores: string[] = [];
    const candidatos = embaralhar(
      chaves.filter((c) => radical(c) !== radical(termo) && !re.test(c)),
      idx + questoes.length * 7
    ).sort((a, b) => Math.abs(a.length - termo.length) - Math.abs(b.length - termo.length));
    for (const c of candidatos) {
      if (distratores.length >= 3) break;
      if (distratores.some((d) => radical(d) === radical(c))) continue;
      distratores.push(c);
    }
    if (distratores.length < 3) continue;

    const alternativas = embaralhar([original, ...distratores], idx + 3);
    questoes.push({
      enunciado: `Complete a lacuna: "${frase.replace(re, "$1_____")}"`,
      alternativas,
      correta: alternativas.indexOf(original),
      explicacao: `Trecho original: "${frase}"`,
    });
    frasesUsadas.add(idx);
    respostasUsadas.add(semAcento(termo));
  }
  return questoes;
}
