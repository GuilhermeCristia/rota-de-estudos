import { escapar, semAcento } from "../gerador";
import type { Questao, TipoQuestao } from "../tipos";

/* Tipos e utilitários compartilhados pelas etapas do gerador de questões. */

export interface Frase {
  texto: string;
  secao?: string;
  i: number;
  pontos: number;
}

export interface Candidata {
  questao: Questao;
  frases: number[]; // índices das frases usadas (não se repetem entre questões)
  secao?: string;
  pontos: number;
  variantes?: [Questao, Questao]; // certo/errado: versão verdadeira e falsa, escolhida depois para equilibrar
}

export const NIVEL: Record<TipoQuestao, Questao["nivel"]> = {
  lacuna: "facil",
  conceito: "facil",
  definicao: "medio",
  numerica: "medio",
  exceto: "medio",
  "certo-errado": "medio",
  afirmativas: "dificil",
  aplicacao: "dificil", // só a IA gera
};

/* ---------- utilitários ---------- */

export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i += 7) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h) || 1;
}

export const igual = (a: string, b: string) =>
  semAcento(a).replace(/\W+/g, " ").trim() === semAcento(b).replace(/\W+/g, " ").trim();

export function maiuscula(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function semPontoFinal(s: string) {
  return s.replace(/[\s.;:]+$/, "");
}

export function regexPalavra(termo: string, flags = "iu") {
  return new RegExp(`(^|[^\\p{L}])(${escapar(termo)})(?=[^\\p{L}]|$)`, flags);
}

export function trecho(f: Frase) {
  return `Trecho do material${f.secao ? ` (${f.secao})` : ""}: "${f.texto}"`;
}

export function questao(
  tipo: TipoQuestao,
  enunciado: string,
  alternativas: string[],
  correta: number,
  explicacao: string,
): Questao {
  return { tipo, nivel: NIVEL[tipo], enunciado, alternativas, correta, explicacao };
}

export function alternativasDistintas(alts: string[]) {
  return (
    alts.every((a) => a.trim()) &&
    new Set(alts.map((a) => semAcento(a).trim())).size === alts.length
  );
}
