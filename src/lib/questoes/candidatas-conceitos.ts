import { embaralhar } from "../sorteio";
import {
  escapar,
  maiuscula,
  semAcento,
  semPontoFinal,
  type Definicao,
  type Frase,
  type Lista,
} from "../material";
import { alternativasDistintas, questao, regexPalavra, trecho, type Candidata } from "./comum";
import { intrusoParecido, termosParecidos } from "./distratores";

/* ---------- 2. candidatas a partir de conceitos: definição, conceito, EXCETO e lacuna ---------- */

export function candidatasDefinicao(
  defs: Definicao[],
  chaves: string[],
  semente: number,
): Candidata[] {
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

export function candidatasExceto(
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

/** Lacuna só em substantivos (conceitos), com distratores do mesmo tipo; conceitos definidos têm prioridade. */
export function candidatasLacuna(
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
