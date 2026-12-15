import { cartaoPendente, VERSAO_CARTOES, type FonteMaterial } from "./cartoes";
import { BIBLIOTECARIA, ESQUELETO, HEROI_LADO, PLANTAS, type Sprite } from "./sprites";
import type { Cartao, Jogo, MapaMental, Partida, Questionario, Registro, Resumo } from "./tipos";

/* Regras da página de mini games: catálogo, material escolhido, o que dá para jogar e recordes. */

export const JOGOS: {
  id: Jogo;
  nome: string;
  descricao: string;
  tecnica: string;
  sprite?: Sprite;
}[] = [
  {
    id: "masmorra",
    nome: "Masmorra do Saber",
    descricao:
      "Explore 3 andares por turnos: cada monstro é uma pergunta, e a Prova Viva espera no fim.",
    tecnica: "Prática de recuperação",
    sprite: ESQUELETO[0],
  },
  {
    id: "corrida",
    nome: "Corrida das Certas",
    descricao: "Leia a afirmação e corra para o portal Certo ou Errado antes de ele chegar.",
    tecnica: "Julgamento rápido",
    sprite: HEROI_LADO[0],
  },
  {
    id: "defesa",
    nome: "Defesa da Biblioteca",
    descricao:
      "Reconheça o conceito pela definição e lance magias nas pragas que comem seus livros.",
    tecnica: "Recordação ativa",
    sprite: BIBLIOTECARIA[0],
  },
  {
    id: "horta",
    nome: "Horta da Memória",
    descricao: "Cada flashcard é uma planta: revise no dia certo para regar e ver a horta florir.",
    tecnica: "Repetição espaçada",
    sprite: PLANTAS[5],
  },
  {
    id: "pares",
    nome: "Ligue os pares",
    descricao: "Ligue cada conceito à sua definição, contra o relógio.",
    tecnica: "Recordação ativa",
  },
  {
    id: "relampago",
    nome: "Certo ou Errado relâmpago",
    descricao: "60 segundos de afirmações; acertos seguidos multiplicam os pontos.",
    tecnica: "Prática de recuperação",
  },
  {
    id: "montar",
    nome: "Monte o mapa",
    descricao: "Encaixe os subtópicos embaralhados nos ramos certos do mapa.",
    tecnica: "Organização do conhecimento",
  },
  {
    id: "flashcards",
    nome: "Flashcards",
    descricao: "Revise na hora certa: cada cartão volta em 1, 3, 7, 15 ou 30 dias.",
    tecnica: "Repetição espaçada",
  },
];

/* Abrem em tela cheia: o cabeçalho flutuante cobriria a tela do jogo no celular. */
export const JOGOS_PIXEL: Jogo[] = ["masmorra", "corrida", "defesa", "horta"];

export interface SelecaoMaterial {
  ms: Registro<MapaMental>[];
  qs: Registro<Questionario>[];
  rs: Registro<Resumo>[];
  titulo: string;
  materiaId?: string;
  ids: Set<string>;
}

/** Materiais da fonte escolhida: "todos", "mapa:<id>", "q:<id>" ou "r:<id>". */
export function selecionarMaterial(
  fonte: string,
  mapas: Registro<MapaMental>[],
  questionarios: Registro<Questionario>[],
  resumos: Registro<Resumo>[],
): SelecaoMaterial {
  const [tipo, id] = fonte.split(":");
  const ms = tipo === "todos" ? mapas : tipo === "mapa" ? mapas.filter((m) => m.id === id) : [];
  const qs =
    tipo === "todos" ? questionarios : tipo === "q" ? questionarios.filter((q) => q.id === id) : [];
  const rs = tipo === "todos" ? resumos : tipo === "r" ? resumos.filter((r) => r.id === id) : [];
  const titulo =
    tipo === "todos"
      ? "Todos os materiais"
      : (ms[0]?.dados.titulo ?? qs[0]?.dados.titulo ?? rs[0]?.dados.titulo ?? "Material");
  const materiaId = ms[0]?.dados.materiaId ?? qs[0]?.dados.materiaId ?? rs[0]?.dados.materiaId;
  return {
    ms,
    qs,
    rs,
    titulo,
    materiaId: tipo === "todos" ? undefined : materiaId,
    ids: new Set([...ms, ...qs, ...rs].map((x) => x.id)),
  };
}

export interface MaterialSemCartoes {
  id: string;
  titulo: string;
  materiaId?: string;
  fonte: FonteMaterial;
}

/** Materiais da seleção que ainda não têm cartões no formato novo. */
export function materiaisSemCartoes(
  selecao: SelecaoMaterial,
  cartoes: Registro<Cartao>[],
): MaterialSemCartoes[] {
  const comNovos = new Set(
    cartoes.filter((c) => (c.dados.versao ?? 0) >= VERSAO_CARTOES).map((c) => c.dados.origem),
  );
  return [
    ...selecao.ms.map((m) => ({
      id: m.id,
      titulo: m.dados.titulo,
      materiaId: m.dados.materiaId,
      fonte: { mapa: m.dados } as FonteMaterial,
    })),
    ...selecao.qs.map((q) => ({
      id: q.id,
      titulo: q.dados.titulo,
      materiaId: q.dados.materiaId,
      fonte: { questionario: q.dados } as FonteMaterial,
    })),
    ...selecao.rs.map((r) => ({
      id: r.id,
      titulo: r.dados.titulo,
      materiaId: r.dados.materiaId,
      fonte: { resumo: r.dados } as FonteMaterial,
    })),
  ].filter((m) => !comNovos.has(m.id));
}

/** Cartões do material escolhido (todos, se a fonte é "todos"). */
export function cartoesDaFonte(
  fonte: string,
  selecao: SelecaoMaterial,
  cartoes: Registro<Cartao>[],
) {
  return cartoes.filter((c) => fonte === "todos" || selecao.ids.has(c.dados.origem));
}

export function pendentesHoje(cartoes: Registro<Cartao>[], hoje = new Date()) {
  return cartoes.filter((c) => cartaoPendente(c.dados, hoje));
}

/** Maior pontuação já feita no jogo (0 se nunca jogou). */
export function recordeDe(partidas: Registro<Partida>[], jogo: Jogo) {
  return Math.max(0, ...partidas.filter((p) => p.dados.jogo === jogo).map((p) => p.dados.pontos));
}

export function ultimasPartidas(partidas: Registro<Partida>[], n = 5) {
  return [...partidas].sort((a, b) => b.dados.data.localeCompare(a.dados.data)).slice(0, n);
}

export interface Contagens {
  pares: number;
  afirmacoes: number;
  perguntas: number;
  montagem: { itens: number; ramos: number } | null;
  pendentes: number;
  cartoes: number;
}

/** Se cada jogo pode começar e o texto que explica por quê. */
export function disponibilidade(c: Contagens): Record<Jogo, { ok: boolean; texto: string }> {
  const semAfirmacoes = "Precisa de questões Certo/Errado, resumos ou mapas com explicações";
  return {
    pares: {
      ok: c.pares >= 4,
      texto:
        c.pares >= 4
          ? `${c.pares} pares disponíveis`
          : "Precisa de 4+ conceitos (de mapas ou resumos)",
    },
    relampago: {
      ok: c.afirmacoes >= 5,
      texto: c.afirmacoes >= 5 ? `${c.afirmacoes} afirmações` : semAfirmacoes,
    },
    montar: {
      ok: !!c.montagem,
      texto: c.montagem
        ? `${c.montagem.itens} subtópicos em ${c.montagem.ramos} ramos`
        : "Precisa de um mapa com 2+ ramos",
    },
    flashcards: {
      ok: c.pendentes > 0,
      texto: c.pendentes
        ? `${c.pendentes} para revisar hoje`
        : c.cartoes
          ? "Tudo revisado por hoje"
          : "Crie os cartões abaixo",
    },
    masmorra: {
      ok: c.perguntas >= 6,
      texto:
        c.perguntas >= 6
          ? `${c.perguntas} perguntas`
          : "Precisa de 6+ perguntas (de questionários, mapas ou resumos)",
    },
    corrida: {
      ok: c.afirmacoes >= 5,
      texto: c.afirmacoes >= 5 ? `${c.afirmacoes} afirmações` : semAfirmacoes,
    },
    defesa: {
      ok: c.pares >= 4,
      texto:
        c.pares >= 4 ? `${c.pares} conceitos` : "Precisa de 4+ conceitos (de mapas ou resumos)",
    },
    horta: {
      ok: c.cartoes > 0,
      texto: !c.cartoes
        ? "Crie os cartões em Flashcards"
        : c.pendentes
          ? `${c.pendentes} plantas com sede`
          : `${c.cartoes} plantas regadas`,
    },
  };
}
