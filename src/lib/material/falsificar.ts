import { embaralhar } from "../sorteio";
import { escapar, maiuscula } from "./texto";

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
export const RE_NUMERO =
  /(^|[^\d.,/])(\d{1,3}(?:,\d+)?)(\s*(?:%|por cento|dias? úteis|dias?|horas?|anos?|meses|mês|minutos?|segundos?|vezes|bits?|bytes?|KB|MB|GB|TB|camadas|etapas|fases|níveis|membros|anos de idade))(?=[^\p{L}]|$)/iu;
export const RE_ANO = /(^|[^\d])(1[6-9]\d\d|20[0-4]\d)(?=[^\d]|$)/u;

export function numerosProximos(n: number, unidade: string, semente: number): number[] {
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
