import { embaralhar } from "../gerador";
import { questao, trecho, type Candidata, type Frase } from "./comum";
import { falsificar, numerosProximos, RE_ANO, RE_NUMERO } from "./falsificar";

/* ---------- 2. candidatas a partir de frases: numérica, certo/errado e afirmativas ---------- */

export function candidatasNumericas(lista: Frase[], semente: number): Candidata[] {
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

export function candidatasCertoErrado(lista: Frase[], semente: number): Candidata[] {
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

export function rotuloCombinacao(v: boolean[]) {
  const r = ["I", "II", "III"].filter((_, i) => v[i]);
  return r.length === 3 ? "I, II e III" : `Apenas ${r.length === 1 ? r[0] : `${r[0]} e ${r[1]}`}`;
}

export function candidatasAfirmativas(lista: Frase[], semente: number): Candidata[] {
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
