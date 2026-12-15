import { describe, expect, it } from "vitest";
import {
  ALTURA_LINHA,
  ESPACO_COLUNA,
  LARGURA_NO,
  PAD_V,
  PALETA,
  caminhosNivel1,
  caminhosNivel2ComFilhos,
  curvaRamo,
  layoutMapa,
  ligacoesVisiveis,
  nomeDeArquivo,
  quebrarTexto,
  tiposPresentes,
  trilha,
} from "./layoutMapa";
import type { NoMapa } from "./tipos";

const MAPA: NoMapa = {
  texto: "Redes",
  filhos: [
    {
      texto: "Modelo OSI",
      filhos: [
        { texto: "Camadas", tipo: "dado", filhos: [{ texto: "Física" }, { texto: "Enlace" }] },
        { texto: "Encapsulamento", tipo: "processo" },
      ],
    },
    { texto: "TCP/IP", filhos: [{ texto: "TCP", tipo: "definicao" }] },
  ],
};

describe("quebrarTexto", () => {
  it("quebra por palavras sem passar do limite", () => {
    expect(quebrarTexto("um dois tres quatro", 9)).toEqual(["um dois", "tres", "quatro"]);
  });

  it("limita a 4 linhas, com reticências na última", () => {
    const linhas = quebrarTexto("aa bb cc dd ee ff", 2);
    expect(linhas).toEqual(["aa", "bb", "cc", "dd…"]);
  });
});

describe("layoutMapa", () => {
  it("põe cada nível numa coluna e dá a cor da paleta a cada ramo", () => {
    const { nos } = layoutMapa(MAPA, new Set());
    const por = (t: string) => nos.find((n) => n.no.texto === t)!;
    expect(por("Redes").x).toBe(0);
    expect(por("Modelo OSI").x).toBe(ESPACO_COLUNA);
    expect(por("Física").x).toBe(3 * ESPACO_COLUNA);
    expect(por("Modelo OSI").cor).toBe(PALETA[0]);
    expect(por("Física").cor).toBe(PALETA[0]);
    expect(por("TCP").cor).toBe(PALETA[1]);
    expect(por("Redes").cor).toBe("var(--destaque)");
  });

  it("centra o pai nos filhos e começa em y = 0", () => {
    const { nos, largura } = layoutMapa(MAPA, new Set());
    expect(Math.min(...nos.map((n) => n.y))).toBe(0);
    const camadas = nos.find((n) => n.no.texto === "Camadas")!;
    const [fisica, enlace] = ["Física", "Enlace"].map((t) => nos.find((n) => n.no.texto === t)!);
    const centro = (n: typeof fisica) => n.y + n.altura / 2;
    expect(centro(camadas)).toBeCloseTo((centro(fisica) + centro(enlace)) / 2);
    expect(largura).toBe(3 * ESPACO_COLUNA + LARGURA_NO);
  });

  it("nó com tipo fica mais alto por causa do selo", () => {
    const { nos } = layoutMapa(MAPA, new Set());
    const enc = nos.find((n) => n.no.texto === "Encapsulamento")!;
    expect(enc.altura).toBe(ALTURA_LINHA + PAD_V * 2 + 14);
  });

  it("esconde os filhos dos caminhos recolhidos", () => {
    const { nos } = layoutMapa(MAPA, new Set(["0.0"]));
    expect(nos.map((n) => n.no.texto)).toEqual(["Redes", "Modelo OSI", "TCP/IP", "TCP"]);
    expect(nos[1].recolhido).toBe(true);
    expect(nos[1].temFilhos).toBe(true);
  });

  it("curvaRamo liga a borda direita do pai à borda esquerda do filho", () => {
    const { nos } = layoutMapa(MAPA, new Set());
    expect(curvaRamo(nos[1])).toMatch(new RegExp(`^M${LARGURA_NO} `));
  });
});

describe("caminhos e tipos", () => {
  it("caminhosNivel1 e caminhosNivel2ComFilhos", () => {
    expect([...caminhosNivel1(MAPA)]).toEqual(["0.0", "0.1"]);
    expect([...caminhosNivel2ComFilhos(MAPA)]).toEqual(["0.0.0"]);
  });

  it("tiposPresentes junta os tipos da árvore toda", () => {
    expect([...tiposPresentes(MAPA)].sort()).toEqual(["dado", "definicao", "processo"]);
  });

  it("trilha vai do tema central até o nó", () => {
    const { nos } = layoutMapa(MAPA, new Set());
    expect(trilha(nos.find((n) => n.no.texto === "Física"))).toEqual([
      "Redes",
      "Modelo OSI",
      "Camadas",
      "Física",
    ]);
  });

  it("ligacoesVisiveis ignora conexões com nós recolhidos", () => {
    const conexoes = [
      { de: "Camadas", para: "TCP", rotulo: "x" },
      { de: "Modelo OSI", para: "TCP/IP", rotulo: "y" },
    ];
    expect(ligacoesVisiveis(layoutMapa(MAPA, new Set()).nos, conexoes)).toHaveLength(2);
    const r = ligacoesVisiveis(layoutMapa(MAPA, new Set(["0.0"])).nos, conexoes);
    expect(r.map((l) => l.c.rotulo)).toEqual(["y"]);
  });
});

describe("nomeDeArquivo", () => {
  it("troca o que não é letra ou número por hífen, em minúsculas", () => {
    expect(nomeDeArquivo("Atos – Atributos", "png")).toBe("atos-atributos.png");
  });

  it("usa um nome padrão quando o título fica vazio", () => {
    expect(nomeDeArquivo("", "svg")).toBe("mapa-mental.svg");
  });
});
