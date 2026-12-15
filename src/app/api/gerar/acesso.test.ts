import { beforeEach, describe, expect, it, vi } from "vitest";

const getUser = vi.fn();
const rpc = vi.fn();
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { getUser }, rpc }),
}));

const { liberarIa, supabaseNoServidor, LIMITE_POR_USUARIO, LIMITE_GLOBAL } =
  await import("./acesso");

describe("liberarIa", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://exemplo.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "chave-publica");
    getUser.mockReset().mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
    rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
  });

  it("libera com sessão válida e registra o uso com os limites", async () => {
    expect(await liberarIa("token", "mapa")).toEqual({ ok: true });
    expect(getUser).toHaveBeenCalledWith("token");
    expect(rpc).toHaveBeenCalledWith("registrar_uso_ia", {
      p_alvo: "mapa",
      p_limite_usuario: LIMITE_POR_USUARIO,
      p_limite_global: LIMITE_GLOBAL,
    });
  });

  it("401 sem token ou com sessão inválida (sem registrar uso)", async () => {
    expect(await liberarIa(null, "mapa")).toMatchObject({ ok: false, status: 401 });

    getUser.mockResolvedValue({ data: { user: null }, error: new Error("jwt expired") });
    expect(await liberarIa("vencido", "mapa")).toMatchObject({ ok: false, status: 401 });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("sem Supabase não há contas: libera sem token e sem tocar no banco", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(supabaseNoServidor()).toBe(false);
    expect(await liberarIa(null, "mapa")).toEqual({ ok: true });
    expect(getUser).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("429 quando o usuário ou o total passa do limite", async () => {
    rpc.mockResolvedValue({ data: "limite_usuario", error: null });
    expect(await liberarIa("token", "questoes")).toMatchObject({
      ok: false,
      status: 429,
      motivo: "usuario",
    });
    rpc.mockResolvedValue({ data: "limite_global", error: null });
    expect(await liberarIa("token", "questoes")).toMatchObject({
      ok: false,
      status: 429,
      motivo: "global",
    });
  });

  it("bloqueia (503) se a função do banco falhar, em vez de liberar sem limite", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    rpc.mockResolvedValue({ data: null, error: { message: "function does not exist" } });
    expect(await liberarIa("token", "resumo")).toMatchObject({ ok: false, status: 503 });
  });
});
