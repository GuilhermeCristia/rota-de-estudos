import { embaralhar } from "../sorteio";
import {
  extrairDefinicoes,
  extrairFrases,
  extrairListas,
  normalizarTexto,
  palavrasChave,
  semAcento,
  substantivos,
} from "../material";
import type { Modo, Questao, TipoQuestao } from "../tipos";
import { candidatasDefinicao, candidatasExceto, candidatasLacuna } from "./candidatas-conceitos";
import {
  candidatasAfirmativas,
  candidatasCertoErrado,
  candidatasNumericas,
} from "./candidatas-frases";
import { hash, type Candidata } from "./comum";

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

/* ---------- 3. montagem ---------- */

/** Coloca a correta na posição pedida, mantendo a ordem relativa das demais. */
export function moverCorreta(q: Questao, posicao: number): Questao {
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
