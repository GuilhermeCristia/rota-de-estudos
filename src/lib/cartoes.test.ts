import { describe, expect, it } from "vitest";
import { dia } from "@/test/dados";
import { MAPA, QUESTIONARIO, RESUMO, MAPAS, QUESTIONARIOS, RESUMOS } from "@/test/materiais";
import {
  cartaoPendente,
  cartoesDoMapa,
  cartoesDoQuestionario,
  cartoesDoResumo,
  INTERVALOS,
  materialParaCartoes,
  novoCartao,
  perguntaOQueE,
  responderCartao,
  VERSAO_CARTOES,
} from "./cartoes";
import type { Cartao } from "./tipos";

describe("flashcards", () => {
  it.each([
    ["Classificação", "O que é classificação?"],
    ["Relógios lógicos", "O que são relógios lógicos?"],
    ["Chamada de Procedimento Remoto (RPC)", "O que é chamada de procedimento remoto (RPC)?"],
    ["TCP", "O que é TCP?"],
  ])("perguntaOQueE(%s)", (termo, pergunta) => {
    expect(perguntaOQueE(termo)).toBe(pergunta);
  });

  it("do mapa: definição, etapas em ordem, lista com quantidade e cuidado", () => {
    const cartoes = cartoesDoMapa(MAPA);
    const frentes = cartoes.map((c) => c.frente);
    expect(cartoes).toContainEqual({
      contexto: "Redes › Conceitos fundamentais",
      frente: "O que é protocolo?",
      verso: "Conjunto de regras que define a comunicação entre dispositivos",
    });
    expect(cartoes).toContainEqual({
      contexto: "Redes",
      frente: "Quais são as 3 etapas de handshake do TCP, em ordem?",
      verso: "1. SYN\n2. SYN-ACK\n3. ACK",
    });
    expect(frentes).toContain("Camadas do TCP/IP: quais são os 4?");
    expect(frentes).toContain("Qual é o cuidado importante sobre firewall?");
  });

  it("do mapa: frase com número vira lacuna", () => {
    const lacuna = cartoesDoMapa(MAPA).find((c) => c.frente.startsWith("Complete:"))!;
    expect(lacuna.frente).toContain("_____");
    expect(lacuna.verso.split("\n")[0]).not.toBe("");
  });

  it("do resumo: definição, sentido inverso (sem entregar o termo) e lacunas", () => {
    const cartoes = cartoesDoResumo(RESUMO);
    expect(cartoes).toContainEqual({
      contexto: "Redes",
      frente: "O que é TCP?",
      verso: "Protocolo orientado à conexão que garante a entrega",
    });
    const inverso = cartoes.find(
      (c) => c.frente.startsWith("Qual conceito é este?") && c.verso === "UDP",
    )!;
    expect(inverso.frente).not.toContain("UDP");
    const lacunas = cartoes.filter((c) => c.frente.startsWith("Complete:"));
    expect(lacunas.length).toBeGreaterThan(0);
    for (const l of lacunas) expect(l.contexto).toBe("Redes › Transporte");
  });

  it("do questionário: deixa de fora EXCETO e afirmativas", () => {
    const cartoes = cartoesDoQuestionario(QUESTIONARIO);
    const frentes = cartoes.map((c) => c.frente);
    expect(frentes).toContain("Certo ou errado? O protocolo UDP garante a entrega dos pacotes.");
    expect(frentes).toContain("O que é protocolo TCP?");
    expect(frentes.some((f) => /EXCETO|Está\(ão\)/.test(f))).toBe(false);
    expect(cartoes.find((c) => c.frente.startsWith("Complete:"))!.verso).toBe("53");
  });

  it("toda frente é uma pergunta completa, nunca um termo solto", () => {
    const todos = [
      ...MAPAS.flatMap(cartoesDoMapa),
      ...RESUMOS.flatMap(cartoesDoResumo),
      ...QUESTIONARIOS.flatMap(cartoesDoQuestionario),
    ];
    expect(todos.length).toBeGreaterThan(20);
    for (const c of todos) {
      expect(c.frente).toMatch(/\?|^Complete:|^Certo ou errado\?/);
      expect(c.verso.trim()).not.toBe("");
    }
  });

  it("materialParaCartoes serializa resumo, mapa e questões", () => {
    const doResumo = materialParaCartoes({ resumo: RESUMO });
    expect(doResumo).toContain("## Transporte");
    expect(doResumo).toContain("- TCP: Protocolo orientado à conexão");
    expect(materialParaCartoes({ mapa: MAPA })).toContain("  - Conceitos fundamentais: Ideias");
    expect(materialParaCartoes({ questionario: QUESTIONARIO })).toContain("Resposta: Errado");
  });
});

describe("repetição espaçada (caixas de Leitner)", () => {
  const HOJE = dia(2026, 2, 1);
  const base = novoCartao({ frente: "O que é TCP?", verso: "Protocolo" }, "mapa-1", "redes", HOJE);

  it("cartão novo começa na caixa 0, pendente hoje, na versão atual", () => {
    expect(base).toMatchObject({
      caixa: 0,
      proxima: "2026-02-01",
      acertos: 0,
      erros: 0,
      origem: "mapa-1",
      materiaId: "redes",
      versao: VERSAO_CARTOES,
    });
    expect(cartaoPendente(base, HOJE)).toBe(true);
  });

  it("cada acerto sobe uma caixa e espaça a revisão (1, 3, 7, 15, 30 dias)", () => {
    let c: Cartao = base;
    const datas: string[] = [];
    for (let i = 0; i < 6; i++) {
      c = responderCartao(c, "acertei", HOJE);
      datas.push(c.proxima);
    }
    expect(INTERVALOS).toEqual([1, 1, 3, 7, 15, 30]);
    expect(datas).toEqual([
      "2026-02-02",
      "2026-02-04",
      "2026-02-08",
      "2026-02-16",
      "2026-03-03",
      "2026-03-03", // a caixa 5 é o teto
    ]);
    expect(c).toMatchObject({ caixa: 5, acertos: 6, erros: 0 });
  });

  it("errar volta para a caixa 0 e revisa amanhã", () => {
    const avancado = { ...base, caixa: 4, acertos: 4 };
    expect(responderCartao(avancado, "errei", HOJE)).toMatchObject({
      caixa: 0,
      proxima: "2026-02-02",
      erros: 1,
      acertos: 4,
    });
  });

  it("só fica pendente a partir da data marcada", () => {
    const depois = responderCartao(base, "acertei", HOJE);
    expect(cartaoPendente(depois, HOJE)).toBe(false);
    expect(cartaoPendente(depois, dia(2026, 2, 2))).toBe(true);
  });
});
