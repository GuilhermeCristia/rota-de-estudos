import {
  encurtar,
  escapar,
  extrairDefinicoes,
  extrairFrases,
  extrairListas,
  maiuscula,
  normalizarTexto,
  palavrasChave,
  semAcento,
  semPontoFinal,
  type Definicao,
  type Frase,
  type Lista,
} from "./material";
import type { ConexaoMapa, MapaMental, NoMapa, TipoNo } from "./tipos";

/*
 * Mapas mentais: geração local (sem IA), validação de mapas vindos da IA ou do
 * usuário e conversão de/para lista de tópicos recuada.
 *
 * O gerador local usa a mesma mineração das questões (questoes.ts): cada seção do
 * material vira um ramo; dentro dele, definições viram nós "definição", listas
 * viram sub-ramos e as frases-chave viram ideias curtas classificadas (atenção,
 * exemplo, processo…), com a frase original como detalhe. Conceitos definidos
 * numa seção e citados em outra geram conexões cruzadas.
 */

export const TIPOS_NO: Record<TipoNo, { rotulo: string; simbolo: string; cor: string }> = {
  definicao: { rotulo: "Definição", simbolo: "≡", cor: "#5b3df5" },
  exemplo: { rotulo: "Exemplo", simbolo: "ex", cor: "#0b7a53" },
  processo: { rotulo: "Processo", simbolo: "→", cor: "#0e7fa6" },
  comparacao: { rotulo: "Comparação", simbolo: "⇄", cor: "#7c3aed" },
  atencao: { rotulo: "Atenção", simbolo: "!", cor: "#c8102e" },
  formula: { rotulo: "Fórmula", simbolo: "ƒ", cor: "#b45309" },
  dado: { rotulo: "Dado", simbolo: "#", cor: "#55516f" },
};

export type MapaGerado = Pick<MapaMental, "raiz" | "resumo" | "conexoes">;

const MAX_RAMOS = 9;
const MAX_FILHOS = 7;

/* ---------- classificação e compressão de frases ---------- */

const CONECTIVOS =
  /^(já|além disso|assim|portanto|dessa forma|desse modo|por exemplo|ou seja|no entanto|contudo|entretanto|em geral|por fim|também|logo|então|nesse sentido|por isso|em resumo)\s*,?\s+/iu;

const FRONTEIRAS = [", ", "; ", " enquanto ", " mas ", " porém ", " pois ", " e "];
// "Na comunicação assíncrona, …" — o que vem antes da vírgula é só uma introdução
const INTRODUTORIA =
  /^(na|no|nas|nos|em|segundo|para|com|de acordo|conforme|ao|durante|após|antes)\s/iu;

/** Ideia curta para o nó (corta numa fronteira de oração que deixe uma ideia completa); a frase inteira vai para o detalhe. */
function ideiaChave(frase: string) {
  const limpa = semPontoFinal(frase.replace(CONECTIVOS, "").replace(/^(o|a|os|as)\s+/i, ""));
  if (limpa.length <= 70) return maiuscula(limpa);
  const cortes = FRONTEIRAS.flatMap((s) => {
    const p = limpa.indexOf(s, 30);
    return p > 0 && p <= 70 && !(s === ", " && INTRODUTORIA.test(limpa)) ? [p] : [];
  });
  return maiuscula(cortes.length ? limpa.slice(0, Math.min(...cortes)) : encurtar(limpa, 70));
}

/** "INTRODUÇÃO AOS SISTEMAS" → "Introdução aos sistemas"; tira a numeração do início. */
/** Algarismo romano (I a XXXIX), com pontuação opcional depois: "I", "IV.", "XII:". */
const ROMANO = /^(?=[IVX])X{0,3}(IX|IV|V?I{0,3})[^\p{L}\d]*$/u;

/** Passa para minúsculas, mas mantém algarismos romanos ("CAPÍTULO I" → "capítulo I"). */
function minusculasExcetoRomanos(t: string) {
  return t.replace(/\S+/g, (p) => (ROMANO.test(p) ? p : p.toLowerCase()));
}

export function tituloDeRamo(titulo: string) {
  const t = titulo.replace(/^[\dIVX]+(\.\d+)*[.)]?\s+/, "").trim();
  return maiuscula(encurtar(t === t.toUpperCase() ? minusculasExcetoRomanos(t) : t, 60));
}

export function classificar(frase: string): TipoNo | undefined {
  if (
    /(^|\s)(não|nunca|exceto|salvo|vedad[oa]s?|proibid[oa]s?|cuidado|atenção|somente|apenas|exclusivamente)(\s|,|$)/iu.test(
      frase,
    )
  )
    return "atencao";
  if (/(por exemplo|como no caso|tais como|a exemplo de)/iu.test(frase)) return "exemplo";
  if (
    /(enquanto|ao passo que|diferentemente|em contraste|por outro lado|ao contrário|já na|já no)/iu.test(
      frase,
    )
  )
    return "comparacao";
  if (/(primeiro|em seguida|depois|etapa|fase|passo|por fim|inicialmente|finalmente)/iu.test(frase))
    return "processo";
  if (/[=×÷√∑]|\b\w+\s*\^\s*\d/u.test(frase)) return "formula";
  if (
    /\d+(?:[.,]\d+)?\s*(%|por cento|dias?|horas?|anos?|meses|camadas|etapas|vezes|bits?|bytes?)/iu.test(
      frase,
    )
  )
    return "dado";
  return undefined;
}

const PROCESSO = /(etapas|fases|passos|ciclo|processo|procedimento|fluxo|sequência)/iu;

/* ---------- construção dos nós ---------- */

function noDefinicao(d: Definicao): NoMapa {
  return {
    texto: maiuscula(d.termo),
    tipo: "definicao",
    detalhe: d.frase.texto,
    filhos: [{ texto: maiuscula(encurtar(semPontoFinal(d.definicao), 80)) }],
  };
}

function noLista(l: Lista): NoMapa {
  return {
    texto: maiuscula(l.cabecalho),
    tipo: PROCESSO.test(l.cabecalho) ? "processo" : undefined,
    detalhe: l.frase?.texto,
    filhos: l.itens.slice(0, MAX_FILHOS).map((i) => ({ texto: maiuscula(i) })),
  };
}

function noFrase(f: Frase): NoMapa {
  return { texto: ideiaChave(f.texto), tipo: classificar(f.texto), detalhe: f.texto };
}

/** Seção em que uma lista com marcadores aparece (a lista não tem frase associada). */
function secaoDaLista(l: Lista, texto: string, lista: Frase[]) {
  if (l.frase) return l.frase.secao;
  const pos = texto.indexOf(l.cabecalho.slice(0, 30));
  if (pos < 0) return undefined;
  // a seção da última frase que aparece antes da lista
  let secao: string | undefined;
  for (const f of lista) {
    const p = texto.indexOf(f.texto.slice(0, 40));
    if (p >= 0 && p < pos) secao = f.secao;
  }
  return secao;
}

function montarRamo(titulo: string, frases: Frase[], defs: Definicao[], listas: Lista[]): NoMapa {
  const usadas = new Set<number>([
    ...defs.map((d) => d.frase.i),
    ...listas.flatMap((l) => (l.frase ? [l.frase.i] : [])),
  ]);
  const filhos: NoMapa[] = [...defs.map(noDefinicao), ...listas.map(noLista)];
  const vagas = Math.max(2, MAX_FILHOS - filhos.length);
  const chave = frases
    .filter((f) => !usadas.has(f.i))
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, vagas)
    .sort((a, b) => a.i - b.i);
  filhos.push(...chave.map(noFrase));
  return { texto: tituloDeRamo(titulo), filhos: filhos.slice(0, MAX_FILHOS) };
}

/** Conceito definido num ramo e citado em outro vira uma conexão cruzada. */
function conexoesLocais(raiz: NoMapa, defs: Definicao[]): ConexaoMapa[] {
  const saida: ConexaoMapa[] = [];
  const ramos = raiz.filhos ?? [];
  for (const d of defs) {
    const re = new RegExp(`(^|[^\\p{L}])${escapar(d.termo)}(?=[^\\p{L}]|$)`, "iu");
    const ramoDef = ramos.findIndex((r) =>
      r.filhos?.some((f) => f.tipo === "definicao" && f.texto === maiuscula(d.termo)),
    );
    ramos.forEach((r, i) => {
      if (i === ramoDef || saida.length >= 6) return;
      const no = r.filhos?.find((f) => f.tipo !== "definicao" && f.detalhe && re.test(f.detalhe));
      if (no && !saida.some((c) => c.de === no.texto))
        saida.push({ de: no.texto, para: maiuscula(d.termo), rotulo: "usa o conceito de" });
    });
  }
  return saida;
}

export function gerarMapaLocal(textoBruto: string, titulo: string): MapaGerado {
  const texto = normalizarTexto(textoBruto);
  const chaves = palavrasChave(texto, 60);
  const lista = extrairFrases(texto, new Set(chaves.map(semAcento)));
  const defs = extrairDefinicoes(lista);
  const listas = extrairListas(texto, lista);

  const secoes = [...new Set(lista.map((f) => f.secao).filter((s): s is string => !!s))];
  let ramos: NoMapa[];

  if (secoes.length >= 3) {
    ramos = secoes.map((s) =>
      montarRamo(
        s,
        lista.filter((f) => f.secao === s),
        defs.filter((d) => d.frase.secao === s),
        listas.filter((l) => secaoDaLista(l, texto, lista) === s),
      ),
    );
    // muitas seções numeradas (1.1, 1.2…): agrupa pelo número de topo
    if (ramos.length > MAX_RAMOS) {
      const grupos = new Map<string, NoMapa>();
      secoes.forEach((s, i) => {
        const topo = s.match(/^(\d+)[.)]/)?.[1] ?? s;
        const g = grupos.get(topo) ?? {
          texto: topo === s ? ramos[i].texto : `Parte ${topo}`,
          filhos: [],
        };
        if (/^\d+[.)]?\s/.test(s) && !/^\d+\.\d/.test(s)) g.texto = ramos[i].texto;
        g.filhos!.push(ramos[i]);
        grupos.set(topo, g);
      });
      ramos = [...grupos.values()].map((g) => (g.filhos!.length === 1 ? g.filhos![0] : g));
    }
  } else {
    // sem títulos: conceitos, listas e grupos por termo-chave
    ramos = [];
    if (defs.length)
      ramos.push({ texto: "Conceitos-chave", filhos: defs.slice(0, MAX_FILHOS).map(noDefinicao) });
    ramos.push(...listas.slice(0, 3).map(noLista));
    const usadas = new Set<number>([
      ...defs.map((d) => d.frase.i),
      ...listas.flatMap((l) => (l.frase ? [l.frase.i] : [])),
    ]);
    for (const termo of chaves) {
      if (ramos.length >= MAX_RAMOS - 1) break;
      const re = new RegExp(`(^|[^\\p{L}])${escapar(termo)}(?=[^\\p{L}]|$)`, "iu");
      const relacionadas = lista.filter((f) => !usadas.has(f.i) && re.test(f.texto)).slice(0, 4);
      if (relacionadas.length < 2) continue;
      relacionadas.forEach((f) => usadas.add(f.i));
      ramos.push({ texto: maiuscula(termo), filhos: relacionadas.map(noFrase) });
    }
  }

  const raiz: NoMapa = {
    texto: titulo,
    filhos: ramos.filter((r) => r.filhos?.length).slice(0, MAX_RAMOS),
  };
  // síntese do mapa: a frase de abertura do material + os temas que ele aborda
  const temas = raiz.filhos!.map((r) => r.texto.toLowerCase());
  const abordagem =
    temas.length > 1
      ? `O material aborda ${temas.slice(0, -1).join(", ")} e ${temas[temas.length - 1]}.`
      : "";
  const sintese = [lista[0]?.texto, abordagem].filter(Boolean).join(" ");
  return { raiz, resumo: sintese || undefined, conexoes: conexoesLocais(raiz, defs) };
}

/* ---------- validação (IA e usuário) ---------- */

const TIPOS_VALIDOS = new Set(Object.keys(TIPOS_NO));

function limparTexto(v: unknown, max: number) {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Garante a forma do mapa: textos limitados, tipos válidos, até 5 níveis e 12 filhos por nó. */
export function normalizarNo(entrada: unknown, prof = 0): NoMapa | null {
  if (!entrada || typeof entrada !== "object") return null;
  const e = entrada as Record<string, unknown>;
  const texto = limparTexto(e.texto, 140);
  if (!texto) return null;
  const no: NoMapa = { texto };
  if (typeof e.tipo === "string" && TIPOS_VALIDOS.has(e.tipo)) no.tipo = e.tipo as TipoNo;
  const detalhe = limparTexto(e.detalhe, 600);
  if (detalhe) no.detalhe = detalhe;
  if (Array.isArray(e.filhos) && prof < 5) {
    const filhos = e.filhos
      .slice(0, 12)
      .map((f) => normalizarNo(f, prof + 1))
      .filter((f): f is NoMapa => !!f);
    if (filhos.length) no.filhos = filhos;
  }
  return no;
}

/** Percorre o mapa a partir de `no`, chamando `fn` com a profundidade e o pai de cada nó. */
export function visitarMapa(
  no: NoMapa,
  fn: (no: NoMapa, prof: number, pai?: NoMapa) => void,
  prof = 0,
  pai?: NoMapa,
) {
  fn(no, prof, pai);
  no.filhos?.forEach((f) => visitarMapa(f, fn, prof + 1, no));
}

export function textosDoMapa(no: NoMapa, saida: string[] = []) {
  saida.push(no.texto);
  no.filhos?.forEach((f) => textosDoMapa(f, saida));
  return saida;
}

export function contarNos(no: NoMapa): number {
  return 1 + (no.filhos ?? []).reduce((t, f) => t + contarNos(f), 0);
}

/** Mantém só conexões cujos dois nós existem no mapa (comparação sem acento/maiúsculas). */
export function normalizarConexoes(entrada: unknown, raiz: NoMapa): ConexaoMapa[] {
  if (!Array.isArray(entrada)) return [];
  const textos = textosDoMapa(raiz);
  const achar = (v: unknown) => {
    const alvo = semAcento(limparTexto(v, 140));
    return textos.find((t) => semAcento(t) === alvo);
  };
  return entrada
    .map((c) => {
      const r = (c ?? {}) as Record<string, unknown>;
      const de = achar(r.de);
      const para = achar(r.para);
      const rotulo = limparTexto(r.rotulo, 40) || "relaciona-se com";
      return de && para && de !== para ? { de, para, rotulo } : null;
    })
    .filter((c): c is ConexaoMapa => !!c)
    .slice(0, 8);
}

/* ---------- lista de tópicos recuada ---------- */

/**
 * Converte uma lista de tópicos em mapa. Recuo (espaços/tab) define o nível;
 * marcadores (-, *, •, 1.) são ignorados; "texto | detalhe" separa o detalhe.
 */
export function topicosParaMapa(entrada: string, titulo: string): NoMapa {
  const linhas = entrada
    .replace(/\t/g, "    ")
    .split("\n")
    .filter((l) => l.trim());
  const raiz: NoMapa = { texto: titulo.trim() || "Mapa mental", filhos: [] };
  const pilha: { nivel: number; no: NoMapa }[] = [{ nivel: -1, no: raiz }];
  for (const linha of linhas) {
    const nivel = linha.match(/^ */)![0].length;
    const conteudo = linha.trim().replace(/^([-*•▪◦]|\d+[.)])\s+/, "");
    const [texto, ...resto] = conteudo.split(" | ");
    const no: NoMapa = { texto: texto.trim() };
    if (resto.length) no.detalhe = resto.join(" | ").trim();
    while (pilha.length > 1 && pilha[pilha.length - 1].nivel >= nivel) pilha.pop();
    const pai = pilha[pilha.length - 1].no;
    (pai.filhos ??= []).push(no);
    pilha.push({ nivel, no });
  }
  // uma única linha sem recuo vira o tema central
  if (raiz.filhos!.length === 1 && raiz.filhos![0].filhos?.length && !titulo.trim())
    return raiz.filhos![0];
  return raiz;
}

export function mapaParaTopicos(raiz: NoMapa): string {
  const linhas: string[] = [];
  const visitar = (no: NoMapa, nivel: number) => {
    linhas.push(`${"  ".repeat(nivel)}- ${no.texto}${no.detalhe ? ` | ${no.detalhe}` : ""}`);
    no.filhos?.forEach((f) => visitar(f, nivel + 1));
  };
  raiz.filhos?.forEach((f) => visitar(f, 0));
  return linhas.join("\n");
}
