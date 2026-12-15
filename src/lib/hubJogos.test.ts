import { describe, expect, it } from "vitest";
import { registro } from "@/test/dados";
import {
  cartoesDaFonte,
  disponibilidade,
  JOGOS,
  JOGOS_PIXEL,
  materiaisSemCartoes,
  pendentesHoje,
  recordeDe,
  selecionarMaterial,
  ultimasPartidas,
  type Contagens,
} from "./hubJogos";
import { VERSAO_CARTOES } from "./cartoes";
import type { Cartao, Jogo, MapaMental, Partida, Questionario, Resumo } from "./tipos";

const mapa = (titulo: string, materiaId?: string): MapaMental => ({
  titulo,
  materiaId,
  origem: "manual",
  raiz: { texto: titulo },
});
const questionario = (titulo: string, materiaId?: string): Questionario => ({
  titulo,
  materiaId,
  origem: "local",
  questoes: [],
});
const resumo = (titulo: string): Resumo => ({
  titulo,
  origem: "local",
  tamanho: "curto",
  visaoGeral: "",
  secoes: [],
  conceitos: [],
  atencao: [],
  revisao: [],
});
const cartao = (origem: string, extra: Partial<Cartao> = {}): Cartao => ({
  frente: "?",
  verso: "!",
  origem,
  caixa: 0,
  proxima: "2026-12-10",
  acertos: 0,
  erros: 0,
  versao: VERSAO_CARTOES,
  ...extra,
});
const partida = (jogo: Jogo, pontos: number, data: string): Partida => ({
  jogo,
  titulo: "x",
  pontos,
  acertos: 1,
  total: 2,
  segundos: 10,
  data,
});

const MAPAS = [registro(mapa("Redes", "m1"), "mp1"), registro(mapa("SO"), "mp2")];
const QS = [registro(questionario("Licitações", "m2"), "q1")];
const RS = [registro(resumo("Resumo de redes"), "r1")];

describe("selecionarMaterial", () => {
  it("'todos' junta tudo, sem matéria", () => {
    const s = selecionarMaterial("todos", MAPAS, QS, RS);
    expect(s.titulo).toBe("Todos os materiais");
    expect(s.materiaId).toBeUndefined();
    expect([...s.ids].sort()).toEqual(["mp1", "mp2", "q1", "r1"]);
  });

  it("um material só, com o título e a matéria dele", () => {
    const s = selecionarMaterial("q:q1", MAPAS, QS, RS);
    expect(s.ms).toHaveLength(0);
    expect(s.qs.map((q) => q.id)).toEqual(["q1"]);
    expect(s.titulo).toBe("Licitações");
    expect(s.materiaId).toBe("m2");
  });

  it("id inexistente dá seleção vazia com título genérico", () => {
    const s = selecionarMaterial("mapa:nada", MAPAS, QS, RS);
    expect(s.ids.size).toBe(0);
    expect(s.titulo).toBe("Material");
  });
});

describe("cartões", () => {
  const cartoes = [
    registro(cartao("mp1"), "c1"),
    registro(cartao("q1", { versao: undefined }), "c2"),
    registro(cartao("mp2", { proxima: "2027-01-01" }), "c3"),
  ];

  it("cartoesDaFonte filtra pela origem, exceto em 'todos'", () => {
    const s = selecionarMaterial("mapa:mp1", MAPAS, QS, RS);
    expect(cartoesDaFonte("mapa:mp1", s, cartoes).map((c) => c.id)).toEqual(["c1"]);
    expect(cartoesDaFonte("todos", s, cartoes)).toHaveLength(3);
  });

  it("pendentesHoje usa a data da próxima revisão", () => {
    expect(pendentesHoje(cartoes, new Date(2026, 11, 14, 12)).map((c) => c.id)).toEqual([
      "c1",
      "c2",
    ]);
  });

  it("materiaisSemCartoes ignora quem já tem cartões no formato novo", () => {
    const s = selecionarMaterial("todos", MAPAS, QS, RS);
    const r = materiaisSemCartoes(s, cartoes);
    expect(r.map((m) => m.id)).toEqual(["q1", "r1"]); // q1 só tem cartão antigo
    expect(r[0]).toMatchObject({ titulo: "Licitações", materiaId: "m2" });
    expect(r[0].fonte.questionario?.titulo).toBe("Licitações");
  });
});

describe("partidas", () => {
  const partidas = [
    registro(partida("pares", 120, "2026-12-01T10:00:00Z")),
    registro(partida("pares", 300, "2026-12-03T10:00:00Z")),
    registro(partida("masmorra", 90, "2026-12-02T10:00:00Z")),
  ];

  it("recordeDe pega o maior por jogo, 0 sem partidas", () => {
    expect(recordeDe(partidas, "pares")).toBe(300);
    expect(recordeDe(partidas, "horta")).toBe(0);
  });

  it("ultimasPartidas ordena da mais recente", () => {
    expect(ultimasPartidas(partidas, 2).map((p) => p.dados.pontos)).toEqual([300, 90]);
  });
});

describe("disponibilidade", () => {
  const nada: Contagens = {
    pares: 0,
    afirmacoes: 0,
    perguntas: 0,
    montagem: null,
    pendentes: 0,
    cartoes: 0,
  };

  it("sem material, nenhum jogo começa", () => {
    const d = disponibilidade(nada);
    expect(Object.values(d).every((x) => !x.ok)).toBe(true);
    expect(d.horta.texto).toBe("Crie os cartões em Flashcards");
    expect(d.flashcards.texto).toBe("Crie os cartões abaixo");
  });

  it("mínimos de cada jogo", () => {
    const d = disponibilidade({
      pares: 4,
      afirmacoes: 5,
      perguntas: 6,
      montagem: { itens: 8, ramos: 3 },
      pendentes: 2,
      cartoes: 7,
    });
    expect(Object.values(d).every((x) => x.ok)).toBe(true);
    expect(d.pares.texto).toBe("4 pares disponíveis");
    expect(d.montar.texto).toBe("8 subtópicos em 3 ramos");
    expect(d.horta.texto).toBe("2 plantas com sede");
    const quase = disponibilidade({ ...nada, pares: 3, afirmacoes: 4, perguntas: 5 });
    expect([quase.pares.ok, quase.relampago.ok, quase.masmorra.ok]).toEqual([false, false, false]);
  });

  it("cartões em dia: flashcards fecha, horta continua aberta", () => {
    const d = disponibilidade({ ...nada, cartoes: 3 });
    expect(d.flashcards).toEqual({ ok: false, texto: "Tudo revisado por hoje" });
    expect(d.horta).toEqual({ ok: true, texto: "3 plantas regadas" });
  });
});

it("todo jogo de pixel art está no catálogo e tem sprite", () => {
  for (const id of JOGOS_PIXEL) expect(JOGOS.find((j) => j.id === id)?.sprite).toBeDefined();
});
