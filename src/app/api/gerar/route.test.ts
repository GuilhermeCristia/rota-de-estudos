import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const rpc = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser }, rpc }),
}));

// o limite por IP é lido quando a rota é carregada
vi.stubEnv("IA_LIMITE_POR_IP", "2");
const { POST } = await import("./route");
const { GET: status } = await import("../status/route");

const TEXTO = "A fotossíntese converte luz em energia química nas plantas. ".repeat(10);
let ip = 0;

function pedido(corpo: unknown, cabecalhos: Record<string, string> = {}, mesmoIp?: string) {
  return new Request("http://localhost/api/gerar", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": mesmoIp ?? `10.0.0.${++ip}`,
      ...cabecalhos,
    },
    body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });
}

const valido = { alvo: "questoes", texto: TEXTO, titulo: "Biologia", quantidade: 3 };

function respostaGemini(
  questoes: unknown = [
    { enunciado: "O que a fotossíntese produz?", alternativas: ["A", "B"], correta: 0 },
  ],
) {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ questoes }) }] } }],
    }),
    { status: 200 },
  );
}

function semSupabase() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
}

function comSupabase() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "chave-publica");
}

describe("POST /api/gerar", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "chave-gemini");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    fetchMock.mockReset().mockImplementation(async () => respostaGemini());
    vi.stubGlobal("fetch", fetchMock);
    getUser.mockReset().mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sem chave de IA responde 501 (o cliente usa o gerador local)", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    semSupabase();
    const r = await POST(pedido(valido));
    expect(r.status).toBe(501);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe("sem Supabase, só com a chave de IA", () => {
    beforeEach(semSupabase);

    it("libera a IA sem login e sem tocar no banco", async () => {
      const r = await POST(pedido(valido));
      expect(r.status).toBe(200);
      expect((await r.json()).questoes).toHaveLength(1);
      expect(fetchMock).toHaveBeenCalledOnce();
      expect(getUser).not.toHaveBeenCalled();
      expect(rpc).not.toHaveBeenCalled();
    });

    it("devolve só as questões válidas da IA", async () => {
      fetchMock.mockImplementation(async () =>
        respostaGemini([
          null,
          { enunciado: "Sem alternativas" },
          { enunciado: "Correta fora", alternativas: ["A", "B"], correta: 5 },
          { enunciado: "Boa?", alternativas: ["A", "B"], correta: 1, nivel: "facil" },
        ]),
      );
      const r = await POST(pedido(valido));
      expect(r.status).toBe(200);
      expect(await r.json()).toEqual({
        questoes: [{ enunciado: "Boa?", alternativas: ["A", "B"], correta: 1, nivel: "facil" }],
      });
    });

    it("continua validando o corpo", async () => {
      expect((await POST(pedido("{quebrado"))).status).toBe(400);
      expect((await POST(pedido({ ...valido, alvo: "outro" }))).status).toBe(400);
      expect((await POST(pedido({ ...valido, texto: "curto" }))).status).toBe(400);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("mantém o limite em memória por IP", async () => {
      const mesmo = "192.168.0.99";
      expect((await POST(pedido(valido, {}, mesmo))).status).toBe(200);
      expect((await POST(pedido(valido, {}, mesmo))).status).toBe(200);
      const r = await POST(pedido(valido, {}, mesmo));
      expect(r.status).toBe(429);
      expect(r.headers.get("retry-after")).toBeTruthy();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  describe("com Supabase", () => {
    beforeEach(comSupabase);

    it("exige login (401 sem token, sem chamar a IA)", async () => {
      const r = await POST(pedido(valido));
      expect(r.status).toBe(401);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(rpc).not.toHaveBeenCalled();
    });

    it("com login, registra o uso e chama a IA", async () => {
      const r = await POST(pedido(valido, { authorization: "Bearer token" }));
      expect(r.status).toBe(200);
      expect(rpc).toHaveBeenCalledWith(
        "registrar_uso_ia",
        expect.objectContaining({ p_alvo: "questoes" }),
      );
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it("respeita o limite do banco", async () => {
      rpc.mockResolvedValue({ data: "limite_usuario", error: null });
      const r = await POST(pedido(valido, { authorization: "Bearer token" }));
      expect(r.status).toBe(429);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});

describe("GET /api/status", () => {
  it("informa se há IA e se ela exige login", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    semSupabase();
    expect(await status().json()).toEqual({ ia: false, exigeLogin: false });

    vi.stubEnv("GEMINI_API_KEY", "chave-gemini");
    expect(await status().json()).toEqual({ ia: true, exigeLogin: false });

    comSupabase();
    expect(await status().json()).toEqual({ ia: true, exigeLogin: true });
  });
});
