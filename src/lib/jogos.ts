import { embaralhar, encurtar, escapar } from "./gerador";
import { chaveDia } from "./indice";
import { falsificar } from "./questoes";
import type { Cartao, MapaMental, NoMapa, Questionario, Resumo } from "./tipos";

/*
 * Conteúdo dos mini games, extraído dos mapas e questionários do próprio aluno
 * (sem IA): pares conceito–definição, afirmações certo/errado, ramos de um mapa
 * para montar e flashcards. E a revisão espaçada dos flashcards (caixas de Leitner).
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

function semPonto(s: string) {
  return s.replace(/[\s.;:]+$/, "");
}

/** Tira o termo da definição, para a definição não entregar a resposta. */
function mascarar(definicao: string, termo: string) {
  return definicao.replace(new RegExp(`(^|[^\\p{L}])${escapar(termo)}(?=[^\\p{L}]|$)`, "giu"), "$1…");
}

function visitar(no: NoMapa, fn: (no: NoMapa, prof: number, pai?: NoMapa) => void, prof = 0, pai?: NoMapa) {
  fn(no, prof, pai);
  no.filhos?.forEach((f) => visitar(f, fn, prof + 1, no));
}

/* ---------- Ligue os pares ---------- */

export function paresDisponiveis(mapas: MapaMental[], questionarios: Questionario[], resumos: Resumo[] = []): Par[] {
  const pares: Par[] = [];
  const add = (termo: string, definicao: string) => {
    const t = termo.trim();
    const d = encurtar(semPonto(mascarar(definicao.trim(), t)), 140);
    if (t.length < 2 || t.length > 60 || d.length < 15 || pares.some((p) => p.termo.toLowerCase() === t.toLowerCase())) return;
    pares.push({ termo: t, definicao: d });
  };
  for (const m of mapas) {
    // definições primeiro (melhores pares); depois qualquer tópico curto com explicação.
    // Ramos principais (nível 1) são categorias ("Conceitos fundamentais"), não conceitos.
    visitar(m.raiz, (no, prof) => {
      if (no.tipo !== "definicao" || prof < 2) return;
      const filho = no.filhos?.length === 1 && !no.filhos[0].filhos?.length ? no.filhos[0].texto : undefined;
      if (filho || no.detalhe) add(no.texto, filho ?? no.detalhe!);
    });
    visitar(m.raiz, (no, prof) => {
      if (prof >= 2 && no.detalhe && no.texto.length <= 50 && no.detalhe.length <= 220) add(no.texto, no.detalhe);
    });
  }
  for (const q of questionarios) {
    for (const x of q.questoes) {
      // "a descrição abaixo corresponde a qual conceito?" → a alternativa certa é o termo
      if (x.tipo !== "conceito") continue;
      const descricao = x.enunciado.split("\n").filter((l) => l.trim()).pop()?.replace(/^["“]|["”]$/g, "");
      if (descricao) add(x.alternativas[x.correta], descricao);
    }
  }
  // glossário dos resumos: já são pares prontos
  for (const r of resumos) r.conceitos.forEach((c) => add(c.termo, c.definicao));
  return pares;
}

/* ---------- Certo ou Errado relâmpago ---------- */

export function afirmacoesDisponiveis(mapas: MapaMental[], questionarios: Questionario[], semente: number, resumos: Resumo[] = []): Afirmacao[] {
  const itens: Afirmacao[] = [];
  for (const q of questionarios) {
    for (const x of q.questoes) {
      if (x.tipo !== "certo-errado" && !(x.alternativas.length === 2 && x.alternativas[0] === "Certo")) continue;
      const texto = x.enunciado.split(/\n\s*\n/).pop()!.trim();
      itens.push({ texto, verdadeira: x.alternativas[x.correta] === "Certo", explicacao: x.explicacao ?? "" });
    }
  }
  const k = { n: 0 };
  for (const m of mapas) {
    const nos: Par[] = [];
    visitar(m.raiz, (no, prof) => {
      if (prof >= 2 && no.detalhe && no.texto.length <= 50 && no.detalhe.length >= 25 && no.detalhe.length <= 200)
        nos.push({ termo: no.texto, definicao: no.detalhe });
    });
    itens.push(...afirmacoesDeConceitos(nos, semente, k));
  }
  for (const r of resumos) {
    itens.push(...afirmacoesDeConceitos(r.conceitos.map((c) => ({ termo: c.termo, definicao: c.definicao })), semente, k));
    // pontos do resumo: metade como estão, metade alterados (antônimo, negação, número)
    for (const p of r.secoes.flatMap((s) => s.pontos)) {
      if (p.length < 40 || p.length > 220 || itens.some((i) => i.texto === p)) continue;
      const queroFalsa = (semente + k.n++) % 2 === 0;
      const falsa = queroFalsa ? falsificar(p, semente + k.n) : null;
      // ponto que não dá para alterar fica de fora na vez da falsa, para não desequilibrar
      if (falsa) itens.push({ texto: falsa.texto, verdadeira: false, explicacao: `Errado: ${falsa.mudanca}. Original: "${p}"` });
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
  const afirmar = (termo: string, def: string) => `${termo}: ${def.charAt(0).toLowerCase()}${semPonto(def.slice(1))}.`;
  lista.forEach((c, i) => {
    const verdade = afirmar(c.termo, c.definicao);
    if ((semente + k.n++) % 2 === 0) {
      itens.push({ texto: verdade, verdadeira: true, explicacao: `Certo. ${verdade}` });
      return;
    }
    const outro = lista[(i + 1 + (semente % Math.max(1, lista.length - 1))) % lista.length];
    if (outro !== c && outro.definicao !== c.definicao) {
      itens.push({ texto: afirmar(c.termo, outro.definicao), verdadeira: false, explicacao: `Errado: essa explicação é de "${outro.termo}". ${verdade}` });
      return;
    }
    const falsa = falsificar(verdade, semente + k.n);
    if (falsa) itens.push({ texto: falsa.texto, verdadeira: false, explicacao: `Errado: ${falsa.mudanca}. ${verdade}` });
  });
  return itens;
}

/* ---------- Monte o mapa ---------- */

export function montagemDoMapa(mapa: MapaMental, semente: number, maxRamos = 4, porRamo = 4): Montagem | null {
  const ramos = (mapa.raiz.filhos ?? []).filter((r) => (r.filhos?.length ?? 0) >= 2);
  if (ramos.length < 2) return null;
  const escolhidos = embaralhar(ramos, semente).slice(0, maxRamos);
  const itens = escolhidos.flatMap((r, i) =>
    embaralhar(r.filhos!, semente + i)
      .slice(0, porRamo)
      .map((f) => ({ texto: f.texto, ramo: i }))
  );
  return { titulo: mapa.titulo, ramos: escolhidos.map((r) => r.texto), itens: embaralhar(itens, semente + 7) };
}

/* ---------- Flashcards ---------- */

export function cartoesDoMapa(mapa: MapaMental): Pick<Cartao, "frente" | "verso">[] {
  const cartoes: Pick<Cartao, "frente" | "verso">[] = [];
  visitar(mapa.raiz, (no, prof, pai) => {
    if (prof === 0) return;
    const contexto = pai && prof > 1 ? `${pai.texto} › ` : "";
    const folhas = (no.filhos ?? []).filter((f) => !f.filhos?.length);
    if (no.tipo === "definicao" && folhas.length === 1 && no.filhos!.length === 1) {
      cartoes.push({ frente: `${contexto}${no.texto}`, verso: folhas[0].texto + (no.detalhe ? `\n\n${no.detalhe}` : "") });
    } else if (no.detalhe && prof >= 2) {
      cartoes.push({ frente: `${contexto}${no.texto}`, verso: no.detalhe });
    } else if (folhas.length >= 2 && folhas.length <= 6 && folhas.length === no.filhos!.length) {
      cartoes.push({ frente: `${contexto}${no.texto}: quais são?`, verso: folhas.map((f) => f.texto).join("\n") });
    }
  });
  return cartoes;
}

/** Do resumo: cada conceito vira um cartão, e cada seção com destaque pergunta a ideia central. */
export function cartoesDoResumo(r: Resumo): Pick<Cartao, "frente" | "verso">[] {
  return [
    ...r.conceitos.map((c) => ({ frente: c.termo, verso: c.definicao })),
    ...r.secoes
      .filter((s) => s.destaque)
      .map((s) => ({ frente: `${s.titulo}: qual é a ideia central?`, verso: `${s.destaque}\n\n${s.pontos.slice(0, 3).map((p) => `• ${p}`).join("\n")}` })),
  ];
}

export function cartoesDoQuestionario(q: Questionario): Pick<Cartao, "frente" | "verso">[] {
  return q.questoes.map((x) => ({
    frente: x.enunciado,
    verso: `${x.alternativas[x.correta]}${x.explicacao ? `\n\n${x.explicacao}` : ""}`,
  }));
}

/** Dias até a próxima revisão em cada caixa (0 = errou: volta amanhã). */
export const INTERVALOS = [1, 1, 3, 7, 15, 30];

function somarDias(dias: number, hoje = new Date()) {
  const d = new Date(hoje);
  d.setDate(d.getDate() + dias);
  return chaveDia(d);
}

export type Resposta = "errei" | "dificil" | "acertei";

/** Atualiza a caixa e a próxima data de revisão de um cartão. */
export function responderCartao(c: Cartao, resposta: Resposta, hoje = new Date()): Cartao {
  if (resposta === "errei") return { ...c, caixa: 0, proxima: somarDias(1, hoje), erros: c.erros + 1 };
  if (resposta === "dificil") {
    const caixa = Math.max(1, c.caixa);
    return { ...c, caixa, proxima: somarDias(Math.max(1, Math.round(INTERVALOS[caixa] / 2)), hoje), acertos: c.acertos + 1 };
  }
  const caixa = Math.min(5, c.caixa + 1);
  return { ...c, caixa, proxima: somarDias(INTERVALOS[caixa], hoje), acertos: c.acertos + 1 };
}

export function cartaoPendente(c: Cartao, hoje = new Date()) {
  return c.proxima <= chaveDia(hoje);
}

export function novoCartao(base: Pick<Cartao, "frente" | "verso">, origem: string, materiaId?: string, hoje = new Date()): Cartao {
  return { ...base, origem, materiaId, caixa: 0, proxima: chaveDia(hoje), acertos: 0, erros: 0 };
}
