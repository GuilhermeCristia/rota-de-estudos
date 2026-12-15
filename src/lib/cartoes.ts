import { chaveDia } from "./indice";
import { visitarMapa } from "./mapa";
import { escapar, mascararTermo, semPontoFinal } from "./material";
import type { Cartao, MapaMental, NoMapa, Questionario, Resumo } from "./tipos";

/*
 * Flashcards: cartões feitos a partir dos mapas, questionários e resumos do próprio
 * aluno (sem IA) e a revisão espaçada (caixas de Leitner).
 */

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
  visitarMapa(mapa.raiz, (no, prof) => {
    if (prof >= 1 && ehTermo(no.texto)) termos.push(no.texto);
  });
  const ramoDe = new Map<NoMapa, string>();
  visitarMapa(mapa.raiz, (no, prof, pai) =>
    ramoDe.set(no, prof <= 1 ? no.texto : (ramoDe.get(pai!) ?? "")),
  );

  visitarMapa(mapa.raiz, (no, prof, pai) => {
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
      frente: `Qual conceito é este? “${semPontoFinal(mascararTermo(c.definicao, c.termo))}”`,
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
    visitarMapa(m.mapa.raiz, (no, prof) =>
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
