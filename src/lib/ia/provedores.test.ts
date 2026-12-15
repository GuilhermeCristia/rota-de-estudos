import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ErroProvedorIa,
  configRaciocinio,
  modelosGemini,
  provedorAnthropic,
  provedorDoAmbiente,
  provedorGemini,
} from "./provedores";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const gemini = (parts: { text?: string; thought?: boolean }[]) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts } }] }), { status: 200 });
const erro = (status: number) => new Response("falhou", { status });
const modeloChamado = (i: number) => /models\/([^:]+):/.exec(fetchMock.mock.calls[i][0])![1];

describe("provedorGemini", () => {
  it("devolve o texto do primeiro modelo, sem as partes de raciocínio", async () => {
    fetchMock.mockResolvedValueOnce(
      gemini([{ text: "pensando…", thought: true }, { text: '{"a":' }, { text: "1}" }]),
    );
    const gerar = provedorGemini("chave", ["m1", "m2"]);
    expect(await gerar("sistema", "usuario")).toBe('{"a":1}');
    expect(fetchMock).toHaveBeenCalledOnce();
    const corpo = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(corpo.systemInstruction.parts[0].text).toBe("sistema");
    expect(corpo.contents[0].parts[0].text).toBe("usuario");
    expect(fetchMock.mock.calls[0][1].headers["x-goog-api-key"]).toBe("chave");
  });

  it("tenta o próximo modelo quando um falha, demora ou volta vazio", async () => {
    fetchMock
      .mockResolvedValueOnce(erro(503))
      .mockRejectedValueOnce(new DOMException("tempo", "TimeoutError"))
      .mockResolvedValueOnce(gemini([]))
      .mockResolvedValueOnce(gemini([{ text: "ok" }]));
    const gerar = provedorGemini("chave", ["m1", "m2", "m3", "m4"]);
    expect(await gerar("s", "u")).toBe("ok");
    expect([0, 1, 2, 3].map(modeloChamado)).toEqual(["m1", "m2", "m3", "m4"]);
  });

  it("se todos falham, lança o último erro (429 continua sendo cota)", async () => {
    fetchMock.mockResolvedValueOnce(erro(503)).mockResolvedValueOnce(erro(429));
    const falha = provedorGemini("chave", ["m1", "m2"])("s", "u");
    await expect(falha).rejects.toBeInstanceOf(ErroProvedorIa);
    await expect(falha).rejects.toMatchObject({ status: 429 });
  });

  it("não começa outra tentativa perto do prazo", async () => {
    let agora = 0;
    fetchMock.mockImplementation(async () => {
      agora += 48_000; // cada tentativa leva 48 s
      return erro(503);
    });
    const gerar = provedorGemini("chave", ["m1", "m2", "m3"], {
      prazoMs: 52_000,
      agora: () => agora,
    });
    await expect(gerar("s", "u")).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("pede pouco raciocínio a cada geração de modelo", () => {
    expect(configRaciocinio("gemini-2.5-flash")).toEqual({ thinkingBudget: 0 });
    expect(configRaciocinio("gemini-2.5-pro")).toEqual({ thinkingBudget: 128 });
    expect(configRaciocinio("gemini-3.5-flash")).toEqual({ thinkingLevel: "low" });
    expect(configRaciocinio("outro")).toBeUndefined();
  });

  it("modelosGemini lê a lista do ambiente ou usa a padrão", () => {
    expect(modelosGemini(" a , b,,")).toEqual(["a", "b"]);
    expect(modelosGemini(undefined)[0]).toBe("gemini-3.5-flash");
  });
});

describe("provedorAnthropic", () => {
  it("junta os blocos de texto da resposta", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          content: [{ type: "text", text: "{" }, { type: "outro" }, { type: "text", text: "}" }],
        }),
      ),
    );
    expect(await provedorAnthropic("chave", "modelo-x")("s", "u")).toBe("{}");
    const corpo = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(corpo).toMatchObject({ model: "modelo-x", system: "s" });
    expect(corpo.messages).toEqual([{ role: "user", content: "u" }]);
  });

  it("lança o status do erro", async () => {
    fetchMock.mockResolvedValueOnce(erro(429));
    await expect(provedorAnthropic("chave", "m")("s", "u")).rejects.toMatchObject({ status: 429 });
  });
});

describe("provedorDoAmbiente", () => {
  it("prefere o Gemini e devolve null sem chave", async () => {
    expect(provedorDoAmbiente({})).toBeNull();
    fetchMock.mockResolvedValue(gemini([{ text: "g" }]));
    await provedorDoAmbiente({ GEMINI_API_KEY: "g", ANTHROPIC_API_KEY: "a" })!("s", "u");
    expect(fetchMock.mock.calls[0][0]).toMatch(/generativelanguage/);
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ content: [] })));
    await provedorDoAmbiente({ ANTHROPIC_API_KEY: "a" })!("s", "u");
    expect(fetchMock.mock.calls[1][0]).toMatch(/anthropic/);
  });
});
