import { describe, expect, it } from "vitest";
import { TEXTO_LICITACOES, TEXTO_REDES } from "@/test/fixtures";
import { dia } from "@/test/dados";
import {
  afirmacoesDisponiveis,
  cartaoPendente,
  cartoesDoMapa,
  cartoesDoQuestionario,
  cartoesDoResumo,
  INTERVALOS,
  materialParaCartoes,
  montagemDoMapa,
  novoCartao,
  paresDisponiveis,
  perguntaOQueE,
  perguntasDisponiveis,
  responderCartao,
  VERSAO_CARTOES,
} from "./jogos";
import { gerarMapaLocal } from "./mapa";
import { gerarQuestoesLocal } from "./questoes";
import { gerarResumoLocal } from "./resumo";
import type { Cartao, MapaMental, Questionario, Resumo } from "./tipos";

/* ---------- material de exemplo ---------- */

const MAPA: MapaMental = {
  titulo: "Redes",
  origem: "manual",
  raiz: {
    texto: "Redes",
    filhos: [
      {
        // nível 1: categoria, não conceito
        texto: "Conceitos fundamentais",
        tipo: "definicao",
        detalhe: "Ideias básicas que todo estudante de redes precisa conhecer.",
        filhos: [
          {
            texto: "Protocolo",
            tipo: "definicao",
            filhos: [{ texto: "Conjunto de regras que define a comunicação entre dispositivos" }],
          },
          {
            texto: "Roteador",
            detalhe:
              "Equipamento que encaminha pacotes entre redes diferentes usando o roteador de borda.",
          },
          { texto: "Latência", detalhe: "Tempo que um pacote leva para ir da origem ao destino." },
        ],
      },
      {
        texto: "Handshake do TCP",
        tipo: "processo",
        filhos: [{ texto: "SYN" }, { texto: "SYN-ACK" }, { texto: "ACK" }],
      },
      {
        texto: "Camadas do TCP/IP",
        filhos: [
          { texto: "Aplicação" },
          { texto: "Transporte" },
          { texto: "Internet" },
          { texto: "Acesso à rede" },
        ],
      },
      {
        texto: "Cuidados",
        filhos: [
          {
            texto: "Firewall",
            tipo: "atencao",
            detalhe: "Não bloqueia ataques que chegam por conexões já autorizadas.",
          },
          {
            texto: "O cabeçalho do UDP tem 8 bytes",
            detalhe: "O cabeçalho do protocolo UDP tem apenas 8 bytes, menor que o do TCP.",
          },
        ],
      },
    ],
  },
};

const QUESTIONARIO: Questionario = {
  titulo: "Redes",
  origem: "local",
  questoes: [
    {
      tipo: "certo-errado",
      enunciado: "Julgue o item a seguir.\n\nO protocolo UDP garante a entrega dos pacotes.",
      alternativas: ["Certo", "Errado"],
      correta: 1,
      explicacao: "O UDP não garante a entrega.",
    },
    {
      tipo: "conceito",
      enunciado:
        'Segundo o material, a descrição abaixo corresponde a qual conceito?\n\n"Sistema que filtra o tráfego da rede de acordo com regras definidas"',
      alternativas: ["VPN", "Firewall", "Roteador", "Switch"],
      correta: 1,
    },
    {
      tipo: "definicao",
      enunciado: "Segundo o material, protocolo TCP é:",
      alternativas: ["Sem conexão", "Orientado à conexão", "Uma camada física", "Um cabo"],
      correta: 1,
    },
    {
      tipo: "exceto",
      enunciado: "São camadas do modelo OSI, EXCETO:",
      alternativas: ["Física", "Enlace", "Firewall", "Rede"],
      correta: 2,
    },
    {
      tipo: "afirmativas",
      enunciado: "Considere as afirmativas.\n\nI. A\nII. B\nIII. C\n\nEstá(ão) correta(s):",
      alternativas: ["Apenas I", "Apenas II", "Apenas I e II", "I, II e III"],
      correta: 3,
    },
    {
      tipo: "lacuna",
      enunciado: 'Complete a lacuna:\n\n"O protocolo DNS usa a porta _____."',
      alternativas: ["53", "80", "22", "443"],
      correta: 0,
    },
  ],
};

const RESUMO: Resumo = {
  titulo: "Redes",
  origem: "local",
  tamanho: "curto",
  visaoGeral: "Visão geral sobre redes de computadores.",
  secoes: [
    {
      titulo: "Transporte",
      destaque: "TCP é confiável, UDP é rápido.",
      pontos: [
        "O protocolo TCP garante a entrega ordenada dos dados entre os processos.",
        "O protocolo UDP tem cabeçalho de 8 bytes e não faz retransmissão.",
      ],
    },
  ],
  conceitos: [
    { termo: "TCP", definicao: "Protocolo orientado à conexão que garante a entrega" },
    { termo: "UDP", definicao: "Protocolo sem conexão que não garante a entrega" },
    { termo: "DNS", definicao: "Serviço que traduz nomes de domínio em endereços IP" },
  ],
  atencao: ["Não confunda TCP com UDP."],
  revisao: ["O que é TCP?"],
};

// material gerado a partir dos textos de exemplo, como o app faz sem IA
const GERADOS = [TEXTO_REDES, TEXTO_LICITACOES].map((texto, i) => ({
  mapa: {
    titulo: `Material ${i}`,
    origem: "local",
    ...gerarMapaLocal(texto, `Material ${i}`),
  } as MapaMental,
  questionario: {
    titulo: `Material ${i}`,
    origem: "local",
    questoes: gerarQuestoesLocal(texto, 12),
  } as Questionario,
  resumo: { ...gerarResumoLocal(texto, `Material ${i}`, "medio") } as Resumo,
}));
const MAPAS = GERADOS.map((g) => g.mapa);
const QUESTIONARIOS = GERADOS.map((g) => g.questionario);
const RESUMOS = GERADOS.map((g) => g.resumo);

/* ---------- testes ---------- */

describe("paresDisponiveis", () => {
  const pares = paresDisponiveis([MAPA], [QUESTIONARIO], [RESUMO]);
  const termos = pares.map((p) => p.termo);

  it("tira pares das definições, dos nós com detalhe, das questões de conceito e dos resumos", () => {
    expect(termos).toEqual(
      expect.arrayContaining([
        "Protocolo",
        "Roteador",
        "Latência",
        "Firewall",
        "TCP",
        "UDP",
        "DNS",
      ]),
    );
    expect(pares.find((p) => p.termo === "Protocolo")!.definicao).toBe(
      "Conjunto de regras que define a comunicação entre dispositivos",
    );
  });

  it("não usa ramos de nível 1 (categorias) como conceito", () => {
    expect(termos).not.toContain("Conceitos fundamentais");
  });

  it("esconde o termo dentro da própria definição", () => {
    const roteador = pares.find((p) => p.termo === "Roteador")!;
    expect(roteador.definicao).not.toMatch(/roteador/i);
    expect(roteador.definicao).toContain("…");
  });

  it("não repete termos (sem diferenciar maiúsculas)", () => {
    const repetido = paresDisponiveis([MAPA, MAPA], [], [RESUMO, RESUMO]);
    const chaves = repetido.map((p) => p.termo.toLowerCase());
    expect(new Set(chaves).size).toBe(chaves.length);
  });
});

describe("afirmacoesDisponiveis", () => {
  const afirmacoes = afirmacoesDisponiveis(MAPAS, QUESTIONARIOS, 3, RESUMOS);

  it("é determinística para a mesma semente", () => {
    expect(afirmacoesDisponiveis(MAPAS, QUESTIONARIOS, 3, RESUMOS)).toEqual(afirmacoes);
  });

  it("aproveita as questões certo/errado com o gabarito certo", () => {
    const [a] = afirmacoesDisponiveis([], [QUESTIONARIO], 1);
    expect(a).toEqual({
      texto: "O protocolo UDP garante a entrega dos pacotes.",
      verdadeira: false,
      explicacao: "O UDP não garante a entrega.",
    });
  });

  it("mistura afirmações verdadeiras e falsas em proporção parecida", () => {
    const verdadeiras = afirmacoes.filter((a) => a.verdadeira).length;
    expect(afirmacoes.length).toBeGreaterThan(10);
    expect(verdadeiras / afirmacoes.length).toBeGreaterThan(0.3);
    expect(verdadeiras / afirmacoes.length).toBeLessThan(0.7);
  });

  it("toda afirmação falsa explica o erro", () => {
    for (const a of afirmacoes.filter((x) => !x.verdadeira))
      expect(a.explicacao).toMatch(/^Errado/);
  });

  it("nos conceitos do resumo, a falsa troca a definição pela de outro conceito", () => {
    const so = afirmacoesDisponiveis([], [], 1, [{ ...RESUMO, secoes: [] }]);
    for (const a of so) {
      const [termo] = a.texto.split(":");
      const original = RESUMO.conceitos.find((c) => c.termo === termo)!;
      const correta = a.texto.toLowerCase().includes(original.definicao.toLowerCase());
      expect(correta).toBe(a.verdadeira);
    }
  });
});

describe("perguntasDisponiveis", () => {
  const perguntas = perguntasDisponiveis(MAPAS, QUESTIONARIOS, 5, RESUMOS);

  it("mantém a alternativa correta apontando para a resposta original", () => {
    const dasQuestoes = perguntasDisponiveis([], [QUESTIONARIO], 9);
    for (const p of dasQuestoes) {
      const original = QUESTIONARIO.questoes.find((q) => q.enunciado === p.enunciado)!;
      expect(p.alternativas[p.correta]).toBe(original.alternativas[original.correta]);
      expect([...p.alternativas].sort()).toEqual([...original.alternativas].sort());
    }
  });

  it("deixa de fora as afirmativas I-II-III, longas demais para a batalha", () => {
    expect(
      perguntasDisponiveis([], [QUESTIONARIO], 9).some((p) => p.enunciado.includes("II. B")),
    ).toBe(false);
  });

  it("toda pergunta tem resposta válida e alternativas sem repetição", () => {
    expect(perguntas.length).toBeGreaterThanOrEqual(20);
    for (const p of perguntas) {
      expect(p.correta).toBeGreaterThanOrEqual(0);
      expect(p.correta).toBeLessThan(p.alternativas.length);
      expect(new Set(p.alternativas).size).toBe(p.alternativas.length);
    }
  });

  it("é determinística para a mesma semente", () => {
    expect(perguntasDisponiveis(MAPAS, QUESTIONARIOS, 5, RESUMOS)).toEqual(perguntas);
  });
});

describe("montagemDoMapa", () => {
  it("precisa de pelo menos 2 ramos com 2 filhos", () => {
    const pobre: MapaMental = {
      ...MAPA,
      raiz: { texto: "R", filhos: [{ texto: "A", filhos: [{ texto: "a1" }, { texto: "a2" }] }] },
    };
    expect(montagemDoMapa(pobre, 1)).toBeNull();
  });

  it("cada item pertence ao ramo indicado e respeita os limites", () => {
    const m = montagemDoMapa(MAPA, 4, 3, 2)!;
    expect(m.titulo).toBe("Redes");
    expect(m.ramos.length).toBe(3);
    for (const item of m.itens) {
      const ramo = MAPA.raiz.filhos!.find((r) => r.texto === m.ramos[item.ramo])!;
      expect(ramo.filhos!.map((f) => f.texto)).toContain(item.texto);
    }
    for (let i = 0; i < m.ramos.length; i++)
      expect(m.itens.filter((x) => x.ramo === i).length).toBeLessThanOrEqual(2);
  });
});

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
