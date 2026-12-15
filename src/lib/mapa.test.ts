import { describe, expect, it } from "vitest";
import { TEXTO_REDES } from "@/test/fixtures";
import {
  contarNos,
  gerarMapaLocal,
  mapaParaTopicos,
  normalizarConexoes,
  normalizarNo,
  textosDoMapa,
  TIPOS_NO,
  tituloDeRamo,
  topicosParaMapa,
} from "./mapa";
import type { NoMapa } from "./tipos";

function profundidade(no: NoMapa): number {
  return 1 + Math.max(0, ...(no.filhos ?? []).map(profundidade));
}

function todos(no: NoMapa): NoMapa[] {
  return [no, ...(no.filhos ?? []).flatMap(todos)];
}

describe("gerarMapaLocal", () => {
  const mapa = gerarMapaLocal(TEXTO_REDES, "Redes de computadores");

  it("usa o título como raiz e as seções do material como ramos", () => {
    expect(mapa.raiz.texto).toBe("Redes de computadores");
    expect(mapa.raiz.filhos!.map((r) => r.texto)).toEqual([
      "Modelo OSI",
      "Protocolo TCP",
      "Protocolo UDP",
      "Endereçamento IP",
      "Segurança em redes",
    ]);
  });

  it("transforma definições em nós do tipo definição com detalhe", () => {
    const defs = todos(mapa.raiz).filter((n) => n.tipo === "definicao");
    expect(defs.map((d) => d.texto)).toEqual(
      expect.arrayContaining(["Modelo OSI", "Protocolo TCP", "Protocolo UDP"]),
    );
    const tcp = defs.find((d) => d.texto === "Protocolo TCP")!;
    expect(tcp.detalhe).toBe(
      "O protocolo TCP é um protocolo orientado à conexão que garante a entrega ordenada dos dados.",
    );
    expect(tcp.filhos).toEqual([
      { texto: "Um protocolo orientado à conexão que garante a entrega ordenada dos dados" },
    ]);
  });

  it("não trata rótulos de aviso como termos definidos", () => {
    const defs = todos(mapa.raiz).filter((n) => n.tipo === "definicao");
    for (const d of defs) expect(d.texto).not.toMatch(/^(atenção|cuidado|não confunda)$/i);
  });

  it("classifica frases de alerta como atenção", () => {
    const atencao = todos(mapa.raiz).filter((n) => n.tipo === "atencao");
    expect(atencao.length).toBeGreaterThan(0);
    expect(atencao.some((n) => /não faz controle de fluxo/.test(n.detalhe ?? ""))).toBe(true);
  });

  it("só usa tipos de nó conhecidos e textos curtos", () => {
    for (const n of todos(mapa.raiz)) {
      if (n.tipo) expect(Object.keys(TIPOS_NO)).toContain(n.tipo);
      expect(n.texto.length).toBeLessThanOrEqual(90);
    }
  });

  it("resume o material com a frase de abertura e os temas", () => {
    expect(mapa.resumo).toContain("O modelo OSI é um modelo de referência");
    expect(mapa.resumo).toContain("O material aborda modelo osi");
  });

  it("só cria conexões entre nós que existem no mapa", () => {
    const textos = textosDoMapa(mapa.raiz);
    for (const c of mapa.conexoes ?? []) {
      expect(textos).toContain(c.de);
      expect(textos).toContain(c.para);
      expect(c.de).not.toBe(c.para);
    }
  });

  it("sem títulos, agrupa em conceitos-chave e termos frequentes", () => {
    const corrido = TEXTO_REDES.split("\n")
      .filter((l) => !/^\d\. /.test(l))
      .join(" ");
    const semSecoes = gerarMapaLocal(corrido, "Redes");
    const ramos = semSecoes.raiz.filhos!.map((r) => r.texto);
    expect(ramos[0]).toBe("Conceitos-chave");
    expect(ramos.length).toBeGreaterThan(1);
    for (const r of semSecoes.raiz.filhos!) expect(r.filhos?.length).toBeGreaterThan(0);
  });

  it("devolve um mapa só com a raiz para texto vazio", () => {
    const vazio = gerarMapaLocal("", "Nada");
    expect(vazio.raiz).toEqual({ texto: "Nada", filhos: [] });
    expect(vazio.resumo).toBeUndefined();
  });
});

describe("tituloDeRamo", () => {
  it("tira a numeração e passa títulos em maiúsculas para frase", () => {
    expect(tituloDeRamo("2.1 INTRODUÇÃO AOS SISTEMAS")).toBe("Introdução aos sistemas");
    expect(tituloDeRamo("3) Protocolo TCP")).toBe("Protocolo TCP");
  });

  it("preserva algarismos romanos ao passar o título para minúsculas", () => {
    expect(tituloDeRamo("CAPÍTULO I – PRINCÍPIOS")).toBe("Capítulo I – princípios");
    expect(tituloDeRamo("TÍTULO XIV: DAS DISPOSIÇÕES FINAIS")).toBe(
      "Título XIV: das disposições finais",
    );
    expect(tituloDeRamo("PARTE II. VISÃO GERAL")).toBe("Parte II. visão geral");
  });

  it("não confunde palavras comuns com algarismos romanos", () => {
    expect(tituloDeRamo("LEI DE ACESSO À INFORMAÇÃO")).toBe("Lei de acesso à informação");
    expect(tituloDeRamo("MIL E UMA NOITES")).toBe("Mil e uma noites");
  });
});

describe("normalizarNo", () => {
  it("rejeita o que não é objeto ou não tem texto", () => {
    expect(normalizarNo(null)).toBeNull();
    expect(normalizarNo("texto")).toBeNull();
    expect(normalizarNo({ texto: "   " })).toBeNull();
    expect(normalizarNo({ texto: 42 })).toBeNull();
  });

  it("limpa espaços, limita o tamanho e descarta tipo inválido", () => {
    const no = normalizarNo({
      texto: "  Camada   de\n rede  ",
      tipo: "inventado",
      detalhe: "x".repeat(800),
    });
    expect(no).toEqual({ texto: "Camada de rede", detalhe: "x".repeat(600) });
    expect(normalizarNo({ texto: "y".repeat(200) })!.texto).toHaveLength(140);
  });

  it("mantém tipos válidos e descarta filhos inválidos", () => {
    const no = normalizarNo({
      texto: "Raiz",
      tipo: "definicao",
      filhos: [{ texto: "A" }, null, { semTexto: true }, { texto: "B", tipo: "formula" }],
    });
    expect(no).toEqual({
      texto: "Raiz",
      tipo: "definicao",
      filhos: [{ texto: "A" }, { texto: "B", tipo: "formula" }],
    });
  });

  it("limita a 12 filhos por nó e a 6 níveis", () => {
    const largo = normalizarNo({
      texto: "Raiz",
      filhos: Array.from({ length: 20 }, (_, i) => ({ texto: `F${i}` })),
    });
    expect(largo!.filhos).toHaveLength(12);

    let fundo: Record<string, unknown> = { texto: "N9" };
    for (let i = 8; i >= 0; i--) fundo = { texto: `N${i}`, filhos: [fundo] };
    expect(profundidade(normalizarNo(fundo)!)).toBe(6);
  });

  it("não cria lista de filhos vazia", () => {
    expect(normalizarNo({ texto: "Só", filhos: [] })).toEqual({ texto: "Só" });
  });
});

describe("normalizarConexoes", () => {
  const raiz: NoMapa = {
    texto: "Redes",
    filhos: [
      { texto: "Protocolo TCP", filhos: [{ texto: "Conexão" }] },
      { texto: "Protocolo UDP" },
    ],
  };

  it("aceita só conexões entre nós existentes, ignorando acento e maiúsculas", () => {
    expect(
      normalizarConexoes(
        [
          { de: "protocolo tcp", para: "PROTOCOLO UDP", rotulo: "contrasta com" },
          { de: "Conexao", para: "Protocolo TCP" },
          { de: "Protocolo TCP", para: "Inexistente", rotulo: "x" },
          { de: "Protocolo TCP", para: "Protocolo TCP", rotulo: "laço" },
          null,
        ],
        raiz,
      ),
    ).toEqual([
      { de: "Protocolo TCP", para: "Protocolo UDP", rotulo: "contrasta com" },
      { de: "Conexão", para: "Protocolo TCP", rotulo: "relaciona-se com" },
    ]);
  });

  it("devolve lista vazia quando a entrada não é lista", () => {
    expect(normalizarConexoes({ de: "Redes" }, raiz)).toEqual([]);
  });

  it("limita a 8 conexões", () => {
    const muitas = Array.from({ length: 12 }, () => ({ de: "Redes", para: "Conexão" }));
    expect(normalizarConexoes(muitas, raiz)).toHaveLength(8);
  });
});

describe("topicosParaMapa", () => {
  it("usa o recuo como nível, ignora marcadores e separa o detalhe com |", () => {
    const mapa = topicosParaMapa(
      [
        "- Camadas",
        "  - Física | transmite bits",
        "  * Enlace",
        "  1. Rede",
        "",
        "• Protocolos",
        "\tTCP | orientado à conexão | confiável",
      ].join("\n"),
      "Redes",
    );
    expect(mapa).toEqual({
      texto: "Redes",
      filhos: [
        {
          texto: "Camadas",
          filhos: [
            { texto: "Física", detalhe: "transmite bits" },
            { texto: "Enlace" },
            { texto: "Rede" },
          ],
        },
        {
          texto: "Protocolos",
          filhos: [{ texto: "TCP", detalhe: "orientado à conexão | confiável" }],
        },
      ],
    });
  });

  it("sem título, uma única linha de topo vira o tema central", () => {
    const mapa = topicosParaMapa("Redes\n  TCP\n  UDP", "");
    expect(mapa).toEqual({ texto: "Redes", filhos: [{ texto: "TCP" }, { texto: "UDP" }] });
  });

  it("sem título e com vários tópicos de topo usa 'Mapa mental'", () => {
    expect(topicosParaMapa("A\nB", " ").texto).toBe("Mapa mental");
  });

  it("ida e volta com mapaParaTopicos preserva o mapa", () => {
    const raiz: NoMapa = {
      texto: "Redes",
      filhos: [
        { texto: "TCP", detalhe: "confiável", filhos: [{ texto: "Handshake" }] },
        { texto: "UDP" },
      ],
    };
    const volta = topicosParaMapa(mapaParaTopicos(raiz), "Redes");
    expect(volta).toEqual(raiz);
    expect(contarNos(volta)).toBe(4);
  });
});
