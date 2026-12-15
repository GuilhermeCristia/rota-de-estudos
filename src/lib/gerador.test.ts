import { describe, expect, it } from "vitest";
import {
  detectarTitulo,
  embaralhar,
  encurtar,
  frases,
  normalizarTexto,
  palavrasChave,
  semAcento,
  tituloIsolado,
} from "./gerador";

describe("normalizarTexto", () => {
  it("remove \\r, junta espaços e tabs e limita linhas em branco seguidas", () => {
    expect(normalizarTexto("  A\r\nB  \t C\n\n\n\nD  ")).toBe("A\nB C\n\nD");
  });

  it("desfaz a hifenização no fim da linha", () => {
    expect(normalizarTexto("a comuni-\ncação entre processos")).toBe(
      "a comunicação entre processos",
    );
  });

  it("mantém o hífen quando a linha seguinte começa com maiúscula", () => {
    expect(normalizarTexto("Pré-\nSal")).toBe("Pré-\nSal");
  });
});

describe("semAcento", () => {
  it("tira acentos e passa para minúsculas", () => {
    expect(semAcento("Ação Fácil ÇÃO")).toBe("acao facil cao");
  });
});

describe("palavrasChave", () => {
  const texto =
    "O protocolo TCP garante entrega. O protocolo UDP não garante entrega. " +
    "Protocolos de rede usam portas. A rede local usa protocolo Ethernet.";

  it("devolve termos repetidos, do mais frequente para o menos, sem stopwords", () => {
    const chaves = palavrasChave(texto);
    expect(chaves[0]).toBe("protocolo");
    expect(chaves).toContain("garante");
    expect(chaves).not.toContain("para");
    expect(chaves).not.toContain("Ethernet"); // aparece uma vez só
  });

  it("respeita o limite", () => {
    expect(palavrasChave(texto, 1)).toHaveLength(1);
  });
});

describe("frases", () => {
  it("divide em frases, descarta títulos e frases curtas demais", () => {
    const texto =
      "1. Introdução\nA fotossíntese converte energia luminosa em energia química nas plantas. Curta. " +
      "Os cloroplastos são as organelas onde a fotossíntese acontece nas células vegetais.";
    expect(frases(texto)).toEqual([
      "A fotossíntese converte energia luminosa em energia química nas plantas.",
      "Os cloroplastos são as organelas onde a fotossíntese acontece nas células vegetais.",
    ]);
  });
});

describe("encurtar", () => {
  it("não mexe em textos curtos", () => {
    expect(encurtar("texto curto", 20)).toBe("texto curto");
  });

  it("corta numa palavra inteira e põe reticências", () => {
    const longo = "A camada de transporte garante a entrega confiável dos dados entre processos";
    const curto = encurtar(longo, 50);
    expect(curto.endsWith("…")).toBe(true);
    expect(curto.length).toBeLessThanOrEqual(51);
    expect(longo.startsWith(curto.slice(0, -1))).toBe(true);
  });
});

describe("detectarTitulo", () => {
  it.each([
    ["1. Introdução", 1],
    ["2.1 Camada física", 2],
    ["3.2.1) Detalhes do protocolo", 3],
    ["1.2.3.4 Muito fundo", 3],
    ["CAPÍTULO I – PRINCÍPIOS", 1],
    ["Unidade 2 - Revisão", 1],
    ["Seção 4 Prazos", 2],
    ["Aula 3", 2],
    ["MODELO OSI", 1],
    ["Art. 5º Todos são iguais perante a lei.", null],
  ] as const)("%s → %s", (linha, nivel) => {
    if (nivel === null) expect(detectarTitulo(linha)).toBeNull();
    else expect(detectarTitulo(linha)).toBe(nivel);
  });

  it.each([
    "O modelo OSI tem sete camadas.",
    "texto comum sem título",
    "ab",
    "X".repeat(91),
    "1. Uma frase numerada que termina em ponto final,",
    "AS CAMADAS DO MODELO DE REFERÊNCIA OSI E SUAS FUNÇÕES PRINCIPAIS NA REDE",
  ])("não é título: %s", (linha) => {
    expect(detectarTitulo(linha)).toBeNull();
  });
});

describe("tituloIsolado", () => {
  const linhas = [
    "",
    "Introdução à fotossíntese",
    "",
    "A fotossíntese é um processo",
    "que ocorre nas folhas",
    "",
    "A clorofila é verde",
    "",
    "Fim.",
    "",
  ];

  it("reconhece linha curta, com inicial maiúscula, entre linhas em branco", () => {
    expect(tituloIsolado(linhas, 1)).toBe(true);
  });

  it("rejeita linhas coladas a outras (quebra de parágrafo de PDF)", () => {
    expect(tituloIsolado(linhas, 3)).toBe(false);
    expect(tituloIsolado(linhas, 4)).toBe(false);
  });

  it("rejeita frases com verbo de ligação e pontuação final", () => {
    expect(tituloIsolado(linhas, 6)).toBe(false);
    expect(tituloIsolado(linhas, 8)).toBe(false);
  });

  it("rejeita a última linha e linhas que começam com minúscula", () => {
    expect(tituloIsolado(["", "Conclusão"], 1)).toBe(false);
    expect(tituloIsolado(["", "conclusão", ""], 1)).toBe(false);
  });
});

describe("embaralhar", () => {
  const lista = [1, 2, 3, 4, 5, 6, 7, 8];

  it("é determinístico para a mesma semente e não altera a lista original", () => {
    expect(embaralhar(lista, 42)).toEqual(embaralhar(lista, 42));
    expect(lista).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("mantém os mesmos elementos", () => {
    expect([...embaralhar(lista, 7)].sort()).toEqual(lista);
  });

  it("muda a ordem com sementes diferentes", () => {
    expect(embaralhar(lista, 1)).not.toEqual(embaralhar(lista, 2));
  });
});
