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
  return definicao.replace(
    new RegExp(`(^|[^\\p{L}])${escapar(termo)}(?=[^\\p{L}]|$)`, "giu"),
    "$1…",
  );
}

function visitar(
  no: NoMapa,
  fn: (no: NoMapa, prof: number, pai?: NoMapa) => void,
  prof = 0,
  pai?: NoMapa,
) {
  fn(no, prof, pai);
  no.filhos?.forEach((f) => visitar(f, fn, prof + 1, no));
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
    const d = encurtar(semPonto(mascarar(definicao.trim(), t)), 140);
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
    visitar(m.raiz, (no, prof) => {
      if (no.tipo !== "definicao" || prof < 2) return;
      const filho =
        no.filhos?.length === 1 && !no.filhos[0].filhos?.length ? no.filhos[0].texto : undefined;
      if (filho || no.detalhe) add(no.texto, filho ?? no.detalhe!);
    });
    visitar(m.raiz, (no, prof) => {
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
    visitar(m.raiz, (no, prof) => {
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
    `${termo}: ${def.charAt(0).toLowerCase()}${semPonto(def.slice(1))}.`;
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

/* ---------- Flashcards ---------- */

/*
 * Formulação segundo as regras de Wozniak (SuperMemo) e Matuschak:
 * - a frente é sempre uma pergunta completa, com uma só resposta certa (nunca um termo solto);
 * - o tema vai em `contexto` ("Redes › Protocolos"), para a pergunta não ficar ambígua;
 * - um cartão = uma ideia; resposta curta primeiro, detalhes depois de uma linha em branco;
 * - formatos variados: definição, conceito a partir da definição (sentido inverso),
 *   lacuna (termo-chave ou número), etapas de processo e listas curtas com a quantidade;
 * - nada que dependa de alternativas (EXCETO, afirmativas I-II-III).
 */

export type BaseCartao = Pick<Cartao, "frente" | "verso" | "contexto">;

/** Versão das regras de formulação; cartões sem versão são do formato antigo. */
export const VERSAO_CARTOES = 2;

const RE_NUMERO_CARTAO =
  /(\d+(?:[.,]\d+)?)(\s*(?:%|por cento|dias?|horas?|anos?|meses|camadas|etapas|fases|níveis|vezes|bits?|bytes?))/iu;

/**
 * Termo no meio da frase: "Classificação" → "classificação" e, em termos com iniciais
 * maiúsculas ("Chamada de Procedimento Remoto (RPC)"), todas as palavras; siglas ficam.
 */
function minusculaInicial(t: string) {
  return t.replace(
    /(^|[\s(“"-])(\p{Lu})(\p{Ll}+)/gu,
    (_, antes: string, l: string, resto: string) => antes + l.toLowerCase() + resto,
  );
}

/** "O que é classificação?" / "O que são relógios lógicos?" (plural pelo núcleo do termo). */
export function perguntaOQueE(termo: string) {
  const plural = /s$/i.test(termo.split(/\s+/)[0]) && !/^\p{Lu}{2,}/u.test(termo);
  return `O que ${plural ? "são" : "é"} ${minusculaInicial(termo)}?`;
}

/** Tópico curto e nominal ("Troca de mensagens"), bom para "O que é…?"; frases com verbo ou números não. */
function ehTermo(t: string) {
  return (
    t.length <= 50 &&
    t.split(/\s+/).length <= 6 &&
    !/\d/.test(t) &&
    !/\s(é|são|foi|possui|permite|garante|exige|deve|pode)\s/iu.test(` ${t} `)
  );
}

const resposta = (curta: string, detalhe?: string) =>
  detalhe && detalhe !== curta ? `${curta}\n\n${detalhe}` : curta;

/** Lacuna: esconde um termo-chave (ou, sem termo, um número) de uma frase do material. */
function lacuna(frase: string, termos: string[]): { frente: string; verso: string } | null {
  if (frase.length < 30 || frase.length > 240) return null;
  const termo = [...termos]
    .sort((a, b) => b.length - a.length)
    .find(
      (t) =>
        t.length >= 3 && new RegExp(`(^|[^\\p{L}])${escapar(t)}(?=[^\\p{L}]|$)`, "iu").test(frase),
    );
  if (termo) {
    const re = new RegExp(`(^|[^\\p{L}])(${escapar(termo)})(?=[^\\p{L}]|$)`, "iu");
    const original = frase.match(re)![2];
    return {
      frente: `Complete: ${frase.replace(re, "$1_____")}`,
      verso: resposta(original, frase),
    };
  }
  const n = frase.match(RE_NUMERO_CARTAO);
  if (n)
    return {
      frente: `Complete: ${frase.replace(n[0], `_____${n[2]}`)}`,
      verso: resposta(n[1], frase),
    };
  return null;
}

export function cartoesDoMapa(mapa: MapaMental): BaseCartao[] {
  const cartoes: BaseCartao[] = [];
  const termos: string[] = [];
  visitar(mapa.raiz, (no, prof) => {
    if (prof >= 1 && ehTermo(no.texto)) termos.push(no.texto);
  });
  const ramoDe = new Map<NoMapa, string>();
  visitar(mapa.raiz, (no, prof, pai) =>
    ramoDe.set(no, prof <= 1 ? no.texto : (ramoDe.get(pai!) ?? "")),
  );

  visitar(mapa.raiz, (no, prof, pai) => {
    if (prof === 0) return;
    const contexto = [mapa.titulo, prof >= 2 ? ramoDe.get(no) : ""].filter(Boolean).join(" › ");
    const folhas = (no.filhos ?? []).filter((f) => !f.filhos?.length);
    const soFolhas = folhas.length === (no.filhos?.length ?? 0);

    if (no.tipo === "processo" && folhas.length >= 2 && folhas.length <= 7 && soFolhas) {
      cartoes.push({
        contexto,
        frente: `Quais são as ${folhas.length} etapas de ${minusculaInicial(no.texto)}, em ordem?`,
        verso: folhas.map((f, i) => `${i + 1}. ${f.texto}`).join("\n"),
      });
    } else if (
      prof >= 2 &&
      no.tipo === "definicao" &&
      folhas.length === 1 &&
      no.filhos!.length === 1
    ) {
      cartoes.push({
        contexto,
        frente: perguntaOQueE(no.texto),
        verso: resposta(folhas[0].texto, no.detalhe),
      });
    } else if (folhas.length >= 2 && folhas.length <= 5 && soFolhas && ehTermo(no.texto)) {
      // lista curta: a quantidade é pista e meta de recordação
      cartoes.push({
        contexto,
        frente: `${no.texto}: quais são os ${folhas.length}?`,
        verso: folhas.map((f) => `• ${f.texto}`).join("\n"),
      });
    } else if (prof >= 2 && no.detalhe && ehTermo(no.texto)) {
      const frente =
        no.tipo === "atencao"
          ? `Qual é o cuidado importante sobre ${minusculaInicial(no.texto)}?`
          : perguntaOQueE(no.texto);
      cartoes.push({ contexto, frente, verso: no.detalhe });
    } else if (prof >= 2 && no.detalhe) {
      const l = lacuna(
        no.detalhe,
        termos.filter((t) => t !== pai?.texto),
      );
      if (l) cartoes.push({ contexto, ...l });
    }
  });
  return cartoes;
}

/** Do resumo: definição, conceito a partir da definição (inverso) e lacunas nos pontos-chave. */
export function cartoesDoResumo(r: Resumo): BaseCartao[] {
  const termos = r.conceitos.map((c) => c.termo);
  const cartoes: BaseCartao[] = r.conceitos.map((c) => ({
    contexto: r.titulo,
    frente: perguntaOQueE(c.termo),
    verso: c.definicao,
  }));
  // sentido inverso para os 5 primeiros: recuperar o nome a partir da ideia
  r.conceitos.slice(0, 5).forEach((c) =>
    cartoes.push({
      contexto: r.titulo,
      frente: `Qual conceito é este? “${semPonto(mascarar(c.definicao, c.termo))}”`,
      verso: c.termo,
    }),
  );
  // até 2 lacunas por seção, em pontos com termo-chave ou número
  for (const s of r.secoes) {
    let feitas = 0;
    for (const p of s.pontos) {
      if (feitas >= 2) break;
      const l = lacuna(p, termos);
      if (l) {
        cartoes.push({ contexto: `${r.titulo} › ${s.titulo}`, ...l });
        feitas++;
      }
    }
  }
  return cartoes;
}

/** Das questões, só as que fazem sentido sem as alternativas. */
export function cartoesDoQuestionario(q: Questionario): BaseCartao[] {
  const cartoes: BaseCartao[] = [];
  for (const x of q.questoes) {
    const certa = x.alternativas[x.correta];
    const corpo = x.enunciado
      .split(/\n\s*\n/)
      .pop()!
      .trim();
    const def = x.enunciado.match(
      /^Segundo o material, (.{2,60}?) (é|são|consiste em|corresponde a|refere-se a)[^:]*:$/u,
    );
    if (
      x.tipo === "certo-errado" ||
      (x.alternativas.length === 2 && x.alternativas[0] === "Certo")
    ) {
      cartoes.push({
        contexto: q.titulo,
        frente: `Certo ou errado? ${corpo}`,
        verso: resposta(certa, x.explicacao),
      });
    } else if (def) {
      cartoes.push({
        contexto: q.titulo,
        frente: perguntaOQueE(def[1]),
        verso: resposta(certa, x.explicacao),
      });
    } else if (x.tipo === "conceito") {
      cartoes.push({ contexto: q.titulo, frente: `Qual conceito é este? ${corpo}`, verso: certa });
    } else if (x.tipo === "lacuna" || x.tipo === "numerica") {
      cartoes.push({
        contexto: q.titulo,
        frente: `Complete: ${corpo.replace(/^["“]|["”]$/g, "")}`,
        verso: resposta(certa, x.explicacao),
      });
    } else if (x.tipo === "aplicacao" || /\?\s*$/.test(corpo)) {
      cartoes.push({ contexto: q.titulo, frente: corpo, verso: resposta(certa, x.explicacao) });
    }
    // EXCETO, afirmativas I-II-III e enunciados "Assinale…" dependem das alternativas: ficam de fora
  }
  return cartoes;
}

/** Texto do material para a IA formular cartões (mapa e resumo em tópicos; questões com a resposta). */
/** Um material do aluno, de um dos três tipos. */
export interface FonteMaterial {
  mapa?: MapaMental;
  resumo?: Resumo;
  questionario?: Questionario;
}

export function materialParaCartoes(m: FonteMaterial) {
  if (m.resumo) {
    const r = m.resumo;
    return [
      r.visaoGeral,
      ...r.secoes.flatMap((s) => [
        `## ${s.titulo}`,
        s.destaque ?? "",
        ...s.pontos.map((p) => `- ${p}`),
      ]),
      "## Conceitos",
      ...r.conceitos.map((c) => `- ${c.termo}: ${c.definicao}`),
      "## Atenção",
      ...r.atencao.map((a) => `- ${a}`),
    ]
      .filter(Boolean)
      .join("\n");
  }
  if (m.mapa) {
    const linhas: string[] = [];
    visitar(m.mapa.raiz, (no, prof) =>
      linhas.push(`${"  ".repeat(prof)}- ${no.texto}${no.detalhe ? `: ${no.detalhe}` : ""}`),
    );
    return linhas.join("\n");
  }
  return (m.questionario?.questoes ?? [])
    .map(
      (x) =>
        `${x.enunciado}\nResposta: ${x.alternativas[x.correta]}${x.explicacao ? `\n${x.explicacao}` : ""}`,
    )
    .join("\n\n");
}

/** Dias até a próxima revisão em cada caixa (0 = errou: volta amanhã). */
export const INTERVALOS = [1, 1, 3, 7, 15, 30];

function somarDias(dias: number, hoje = new Date()) {
  const d = new Date(hoje);
  d.setDate(d.getDate() + dias);
  return chaveDia(d);
}

export type Resposta = "errei" | "acertei";

/** Atualiza a caixa e a próxima data de revisão de um cartão. */
export function responderCartao(c: Cartao, resposta: Resposta, hoje = new Date()): Cartao {
  if (resposta === "errei")
    return { ...c, caixa: 0, proxima: somarDias(1, hoje), erros: c.erros + 1 };
  const caixa = Math.min(5, c.caixa + 1);
  return { ...c, caixa, proxima: somarDias(INTERVALOS[caixa], hoje), acertos: c.acertos + 1 };
}

export function cartaoPendente(c: Cartao, hoje = new Date()) {
  return c.proxima <= chaveDia(hoje);
}

export function novoCartao(
  base: BaseCartao,
  materialDeOrigem: string,
  materiaId?: string,
  hoje = new Date(),
): Cartao {
  return {
    ...base,
    origem: materialDeOrigem, // nome do campo gravado (ver docs/adr/0004)
    materiaId,
    versao: VERSAO_CARTOES,
    caixa: 0,
    proxima: chaveDia(hoje),
    acertos: 0,
    erros: 0,
  };
}
