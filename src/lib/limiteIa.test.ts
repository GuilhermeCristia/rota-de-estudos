import { describe, expect, it } from "vitest";
import {
  LIMITE_TEXTO,
  LimitadorJanela,
  inteiroDoAmbiente,
  ipDaRequisicao,
  tokenDoCabecalho,
  validarPedido,
} from "./limiteIa";

const TEXTO = "O direito administrativo estuda a organização da administração pública. ".repeat(5);

describe("validarPedido", () => {
  it("aceita um pedido válido e preenche os padrões", () => {
    const v = validarPedido({ texto: TEXTO, alvo: "mapa" });
    expect(v).toEqual({
      ok: true,
      pedido: {
        texto: TEXTO,
        titulo: "Material",
        quantidade: 10,
        modo: "universitario",
        alvo: "mapa",
        tamanho: "medio",
      },
    });
  });

  it("aceita os quatro alvos", () => {
    for (const alvo of ["mapa", "questoes", "resumo", "cartoes"])
      expect(validarPedido({ texto: TEXTO, alvo }).ok).toBe(true);
  });

  it("recusa corpo que não é objeto", () => {
    for (const corpo of [null, "texto", 42, [TEXTO]])
      expect(validarPedido(corpo)).toMatchObject({ ok: false, status: 400 });
  });

  it("recusa alvo ausente ou desconhecido", () => {
    expect(validarPedido({ texto: TEXTO })).toMatchObject({ ok: false, status: 400 });
    expect(validarPedido({ texto: TEXTO, alvo: "poema" })).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(validarPedido({ texto: TEXTO, alvo: "toString" })).toMatchObject({ ok: false });
  });

  it("recusa texto ausente, curto ou só com espaços", () => {
    expect(validarPedido({ alvo: "mapa" })).toMatchObject({ ok: false, status: 400 });
    expect(validarPedido({ alvo: "mapa", texto: 123 })).toMatchObject({ ok: false, status: 400 });
    expect(validarPedido({ alvo: "mapa", texto: "curto" })).toMatchObject({ ok: false });
    expect(validarPedido({ alvo: "mapa", texto: " ".repeat(500) })).toMatchObject({ ok: false });
  });

  it("recusa texto acima do limite com 413 (o cliente corta antes de enviar)", () => {
    expect(validarPedido({ alvo: "mapa", texto: "a".repeat(LIMITE_TEXTO) }).ok).toBe(true);
    expect(validarPedido({ alvo: "mapa", texto: "a".repeat(LIMITE_TEXTO + 1) })).toMatchObject({
      ok: false,
      status: 413,
    });
  });

  it("limita quantidade, título, modo e tamanho", () => {
    const v = validarPedido({
      texto: TEXTO,
      alvo: "questoes",
      quantidade: 500,
      titulo: "  " + "x".repeat(300),
      modo: "concurseiro",
      tamanho: "detalhado",
    });
    if (!v.ok) throw new Error("deveria aceitar");
    expect(v.pedido.quantidade).toBe(20);
    expect(v.pedido.titulo).toHaveLength(200);
    expect(v.pedido.modo).toBe("concurseiro");
    expect(v.pedido.tamanho).toBe("detalhado");

    const w = validarPedido({
      texto: TEXTO,
      alvo: "resumo",
      quantidade: -4,
      modo: "hacker",
      tamanho: "enorme",
    });
    if (!w.ok) throw new Error("deveria aceitar");
    expect(w.pedido.quantidade).toBe(3);
    expect(w.pedido.modo).toBe("universitario");
    expect(w.pedido.tamanho).toBe("medio");
  });
});

describe("tokenDoCabecalho", () => {
  it("lê o token Bearer", () => {
    expect(tokenDoCabecalho("Bearer abc.def.ghi")).toBe("abc.def.ghi");
    expect(tokenDoCabecalho("bearer   xyz ")).toBe("xyz");
  });

  it("devolve null sem token válido", () => {
    expect(tokenDoCabecalho(null)).toBeNull();
    expect(tokenDoCabecalho("")).toBeNull();
    expect(tokenDoCabecalho("Basic abc")).toBeNull();
    expect(tokenDoCabecalho("Bearer")).toBeNull();
    expect(tokenDoCabecalho("Bearer a b")).toBeNull();
  });
});

describe("ipDaRequisicao", () => {
  it("usa o primeiro IP de x-forwarded-for", () => {
    const h = new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1", "x-real-ip": "10.0.0.2" });
    expect(ipDaRequisicao(h)).toBe("203.0.113.7");
  });

  it("cai em x-real-ip e depois em 'desconhecido'", () => {
    expect(ipDaRequisicao(new Headers({ "x-real-ip": "198.51.100.1" }))).toBe("198.51.100.1");
    expect(ipDaRequisicao(new Headers())).toBe("desconhecido");
  });
});

describe("LimitadorJanela", () => {
  it("permite até o máximo dentro da janela e depois recusa", () => {
    const l = new LimitadorJanela(3, 60_000);
    expect(l.tentar("ip", 0).permitido).toBe(true);
    expect(l.tentar("ip", 1_000).permitido).toBe(true);
    expect(l.tentar("ip", 2_000).permitido).toBe(true);
    expect(l.tentar("ip", 3_000)).toEqual({ permitido: false, tentarEmMs: 57_000 });
  });

  it("libera de novo quando as chamadas antigas saem da janela", () => {
    const l = new LimitadorJanela(2, 60_000);
    l.tentar("ip", 0);
    l.tentar("ip", 30_000);
    expect(l.tentar("ip", 59_999).permitido).toBe(false);
    expect(l.tentar("ip", 60_000).permitido).toBe(true);
    expect(l.tentar("ip", 60_001).permitido).toBe(false);
  });

  it("recusas não contam como uso", () => {
    const l = new LimitadorJanela(1, 10_000);
    l.tentar("ip", 0);
    for (let t = 1; t < 10; t++) l.tentar("ip", t * 1_000);
    expect(l.tentar("ip", 10_000).permitido).toBe(true);
  });

  it("conta cada chave separadamente", () => {
    const l = new LimitadorJanela(1, 60_000);
    expect(l.tentar("a", 0).permitido).toBe(true);
    expect(l.tentar("b", 0).permitido).toBe(true);
    expect(l.tentar("a", 1).permitido).toBe(false);
  });

  it("não guarda chaves sem limite (descarta as paradas e as mais antigas)", () => {
    const l = new LimitadorJanela(5, 1_000, 3);
    l.tentar("a", 0);
    l.tentar("b", 0);
    l.tentar("c", 2_000);
    l.tentar("d", 2_000); // a e b já saíram da janela
    expect(l.tamanho).toBe(2);
    l.tentar("e", 2_100);
    l.tentar("f", 2_200); // todas ativas: sai a mais antiga (c)
    expect(l.tamanho).toBe(3);
    expect(l.tentar("c", 2_300).permitido).toBe(true);
  });
});

describe("inteiroDoAmbiente", () => {
  it("lê inteiros positivos e cai no padrão no resto", () => {
    expect(inteiroDoAmbiente("50", 30)).toBe(50);
    expect(inteiroDoAmbiente(undefined, 30)).toBe(30);
    expect(inteiroDoAmbiente("", 30)).toBe(30);
    expect(inteiroDoAmbiente("0", 30)).toBe(30);
    expect(inteiroDoAmbiente("-5", 30)).toBe(30);
    expect(inteiroDoAmbiente("2.5", 30)).toBe(30);
    expect(inteiroDoAmbiente("abc", 30)).toBe(30);
  });
});
