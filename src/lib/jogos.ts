import { visitarMapa } from "./mapa";
import { encurtar, falsificar, mascararTermo, semPontoFinal } from "./material";
import { embaralhar } from "./sorteio";
import type { MapaMental, Questionario, Resumo } from "./tipos";

/*
 * Conteúdo dos mini games, extraído dos mapas e questionários do próprio aluno
 * (sem IA): pares conceito–definição, afirmações certo/errado, ramos de um mapa
 * para montar e perguntas dos jogos em pixel art. Os flashcards ficam em cartoes.ts.
 */

export interface Par {
  termo: string;
  definicao: string;
}

export interface Afirmacao {
  texto: string;
  verdadeira: boolean;
  explicacao: string;
}

export interface Montagem {
  titulo: string;
  ramos: string[];
  itens: { texto: string; ramo: number }[];
}

/* ---------- Ligue os pares ---------- */

export function paresDisponiveis(
  mapas: MapaMental[],
  questionarios: Questionario[],
  resumos: Resumo[] = [],
): Par[] {
  const pares: Par[] = [];
  const add = (termo: string, definicao: string) => {
    const t = termo.trim();
    const d = encurtar(semPontoFinal(mascararTermo(definicao.trim(), t)), 140);
    if (
      t.length < 2 ||
      t.length > 60 ||
      d.length < 15 ||
      pares.some((p) => p.termo.toLowerCase() === t.toLowerCase())
    )
      return;
    pares.push({ termo: t, definicao: d });
  };
  for (const m of mapas) {
    // definições primeiro (melhores pares); depois qualquer tópico curto com explicação.
    // Ramos principais (nível 1) são categorias ("Conceitos fundamentais"), não conceitos.
    visitarMapa(m.raiz, (no, prof) => {
      if (no.tipo !== "definicao" || prof < 2) return;
      const filho =
        no.filhos?.length === 1 && !no.filhos[0].filhos?.length ? no.filhos[0].texto : undefined;
      if (filho || no.detalhe) add(no.texto, filho ?? no.detalhe!);
    });
    visitarMapa(m.raiz, (no, prof) => {
      if (prof >= 2 && no.detalhe && no.texto.length <= 50 && no.detalhe.length <= 220)
        add(no.texto, no.detalhe);
    });
  }
  for (const q of questionarios) {
    for (const x of q.questoes) {
      // "a descrição abaixo corresponde a qual conceito?" → a alternativa certa é o termo
      if (x.tipo !== "conceito") continue;
      const descricao = x.enunciado
        .split("\n")
        .filter((l) => l.trim())
        .pop()
        ?.replace(/^["“]|["”]$/g, "");
      if (descricao) add(x.alternativas[x.correta], descricao);
    }
  }
  // glossário dos resumos: já são pares prontos
  for (const r of resumos) r.conceitos.forEach((c) => add(c.termo, c.definicao));
  return pares;
}

/* ---------- Certo ou Errado relâmpago ---------- */

export function afirmacoesDisponiveis(
  mapas: MapaMental[],
  questionarios: Questionario[],
  semente: number,
  resumos: Resumo[] = [],
): Afirmacao[] {
  const itens: Afirmacao[] = [];
  for (const q of questionarios) {
    for (const x of q.questoes) {
      if (
        x.tipo !== "certo-errado" &&
        !(x.alternativas.length === 2 && x.alternativas[0] === "Certo")
      )
        continue;
      const texto = x.enunciado
        .split(/\n\s*\n/)
        .pop()!
        .trim();
      itens.push({
        texto,
        verdadeira: x.alternativas[x.correta] === "Certo",
        explicacao: x.explicacao ?? "",
      });
    }
  }
  const k = { n: 0 };
  for (const m of mapas) {
    const nos: Par[] = [];
    visitarMapa(m.raiz, (no, prof) => {
      if (
        prof >= 2 &&
        no.detalhe &&
        no.texto.length <= 50 &&
        no.detalhe.length >= 25 &&
        no.detalhe.length <= 200
      )
        nos.push({ termo: no.texto, definicao: no.detalhe });
    });
    itens.push(...afirmacoesDeConceitos(nos, semente, k));
  }
  for (const r of resumos) {
    itens.push(
      ...afirmacoesDeConceitos(
        r.conceitos.map((c) => ({ termo: c.termo, definicao: c.definicao })),
        semente,
        k,
      ),
    );
    // pontos do resumo: metade como estão, metade alterados (antônimo, negação, número)
    for (const p of r.secoes.flatMap((s) => s.pontos)) {
      if (p.length < 40 || p.length > 220 || itens.some((i) => i.texto === p)) continue;
      const queroFalsa = (semente + k.n++) % 2 === 0;
      const falsa = queroFalsa ? falsificar(p, semente + k.n) : null;
      // ponto que não dá para alterar fica de fora na vez da falsa, para não desequilibrar
      if (falsa)
        itens.push({
          texto: falsa.texto,
          verdadeira: false,
          explicacao: `Errado: ${falsa.mudanca}. Original: "${p}"`,
        });
      else if (!queroFalsa) itens.push({ texto: p, verdadeira: true, explicacao: `Certo. "${p}"` });
    }
  }
  return embaralhar(itens, semente);
}

/**
 * "Conceito: explicação". Metade fica como está; na outra metade a explicação é trocada
 * pela de outro conceito da mesma lista (o erro mais plausível) ou alterada por antônimo/negação.
 * `k` é um contador compartilhado entre listas, para alternar certo/errado no conjunto todo.
 */
function afirmacoesDeConceitos(lista: Par[], semente: number, k: { n: number }): Afirmacao[] {
  const itens: Afirmacao[] = [];
  const afirmar = (termo: string, def: string) =>
    `${termo}: ${def.charAt(0).toLowerCase()}${semPontoFinal(def.slice(1))}.`;
  lista.forEach((c, i) => {
    const verdade = afirmar(c.termo, c.definicao);
    if ((semente + k.n++) % 2 === 0) {
      itens.push({ texto: verdade, verdadeira: true, explicacao: `Certo. ${verdade}` });
      return;
    }
    const outro = lista[(i + 1 + (semente % Math.max(1, lista.length - 1))) % lista.length];
    if (outro !== c && outro.definicao !== c.definicao) {
      itens.push({
        texto: afirmar(c.termo, outro.definicao),
        verdadeira: false,
        explicacao: `Errado: essa explicação é de "${outro.termo}". ${verdade}`,
      });
      return;
    }
    const falsa = falsificar(verdade, semente + k.n);
    if (falsa)
      itens.push({
        texto: falsa.texto,
        verdadeira: false,
        explicacao: `Errado: ${falsa.mudanca}. ${verdade}`,
      });
  });
  return itens;
}

/* ---------- Perguntas dos jogos em pixel art (Masmorra do Saber) ---------- */

export interface PerguntaJogo {
  enunciado: string;
  alternativas: string[];
  correta: number;
  explicacao: string;
}

/**
 * Perguntas curtas o bastante para a tela de batalha: questões dos questionários,
 * conceitos dos pares ("qual conceito é este?") e, para completar, certo/errado.
 */
export function perguntasDisponiveis(
  mapas: MapaMental[],
  questionarios: Questionario[],
  semente: number,
  resumos: Resumo[] = [],
): PerguntaJogo[] {
  const itens: PerguntaJogo[] = [];
  for (const q of questionarios) {
    for (const x of q.questoes) {
      // afirmativas I-II-III não cabem no celular sem rolar durante a batalha
      if (
        x.tipo === "afirmativas" ||
        x.enunciado.length > 360 ||
        x.alternativas.some((a) => a.length > 170)
      )
        continue;
      const fixa =
        x.alternativas.length === 2 || x.alternativas.some((a) => /anteriores|acima/i.test(a));
      const ordem = fixa
        ? x.alternativas.map((_, i) => i)
        : embaralhar(
            x.alternativas.map((_, i) => i),
            semente + itens.length,
          );
      itens.push({
        enunciado: x.enunciado,
        alternativas: ordem.map((i) => x.alternativas[i]),
        correta: ordem.indexOf(x.correta),
        explicacao: x.explicacao ?? "",
      });
    }
  }
  const pares = paresDisponiveis(mapas, questionarios, resumos);
  if (pares.length >= 4) {
    pares.forEach((p, i) => {
      if (itens.some((x) => x.enunciado.includes(p.definicao))) return;
      const outros = embaralhar(
        pares.filter((o) => o !== p),
        semente + i,
      )
        .slice(0, 3)
        .map((o) => o.termo);
      const alternativas = embaralhar([p.termo, ...outros], semente + i + 1);
      itens.push({
        enunciado: `Qual conceito é este?
“${p.definicao}”`,
        alternativas,
        correta: alternativas.indexOf(p.termo),
        explicacao: "",
      });
    });
  }
  if (itens.length < 20) {
    for (const a of afirmacoesDisponiveis(mapas, questionarios, semente, resumos).slice(
      0,
      20 - itens.length,
    )) {
      if (a.texto.length > 360 || itens.some((x) => x.enunciado.includes(a.texto))) continue;
      itens.push({
        enunciado: a.texto,
        alternativas: ["Certo", "Errado"],
        correta: a.verdadeira ? 0 : 1,
        explicacao: a.explicacao,
      });
    }
  }
  return embaralhar(itens, semente);
}

/* ---------- Monte o mapa ---------- */

export function montagemDoMapa(
  mapa: MapaMental,
  semente: number,
  maxRamos = 4,
  porRamo = 4,
): Montagem | null {
  const ramos = (mapa.raiz.filhos ?? []).filter((r) => (r.filhos?.length ?? 0) >= 2);
  if (ramos.length < 2) return null;
  const escolhidos = embaralhar(ramos, semente).slice(0, maxRamos);
  const itens = escolhidos.flatMap((r, i) =>
    embaralhar(r.filhos!, semente + i)
      .slice(0, porRamo)
      .map((f) => ({ texto: f.texto, ramo: i })),
  );
  return {
    titulo: mapa.titulo,
    ramos: escolhidos.map((r) => r.texto),
    itens: embaralhar(itens, semente + 7),
  };
}
