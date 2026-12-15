/*
 * Provedores de IA: geram texto a partir de uma mensagem de sistema e uma de usuário.
 * Há dois (Gemini e Anthropic), com a mesma forma; a rota escolhe pelo ambiente.
 */

/** Gera o texto de resposta da IA. */
export type ProvedorIa = (sistema: string, usuario: string) => Promise<string>;

/** Falha do provedor, com o status que a rota usa para responder (429 = cota do provedor). */
export class ErroProvedorIa extends Error {
  constructor(
    public status: number,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = "ErroProvedorIa";
  }
}

export const MODELOS_GEMINI_PADRAO = "gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3.8-flash";

/**
 * Modelos do Gemini em ordem de preferência; se um falhar (cota 429, sobrecarga 503) ou demorar, tenta o próximo.
 * O 3.5 Flash é o melhor equilíbrio (~10 s por mapa); o 3.8 Flash é mais profundo, mas passa de 60 s.
 */
export function modelosGemini(lista: string | undefined) {
  return (lista || MODELOS_GEMINI_PADRAO)
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

// pouco "raciocínio": a tarefa é organizar o texto, e a função tem tempo limitado na Vercel
export function configRaciocinio(modelo: string) {
  if (/^gemini-2\.5/.test(modelo)) return { thinkingBudget: modelo.includes("pro") ? 128 : 0 };
  if (/^gemini-3/.test(modelo)) return { thinkingLevel: "low" };
  return undefined;
}

// a Vercel encerra a função aos 60 s; cada tentativa só usa o tempo que sobra até este prazo
const PRAZO_MS = 52_000;
// com menos que isso até o prazo, não vale começar outra tentativa
const MINIMO_POR_TENTATIVA_MS = 5_000;

export function provedorGemini(
  chave: string,
  modelos: string[],
  opcoes: { prazoMs?: number; agora?: () => number } = {},
): ProvedorIa {
  const prazoMs = opcoes.prazoMs ?? PRAZO_MS;
  const agora = opcoes.agora ?? Date.now;
  return async (sistema, usuario) => {
    let ultimoErro: ErroProvedorIa | null = null;
    const inicio = agora();
    for (const modelo of modelos) {
      const resta = prazoMs - (agora() - inicio);
      if (resta < MINIMO_POR_TENTATIVA_MS) break;
      const raciocinio = configRaciocinio(modelo);
      let resposta: Response;
      try {
        resposta = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
          {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": chave },
            signal: AbortSignal.timeout(resta),
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: sistema }] },
              contents: [{ role: "user", parts: [{ text: usuario }] }],
              generationConfig: {
                responseMimeType: "application/json",
                maxOutputTokens: 16000,
                temperature: 0.7,
                ...(raciocinio ? { thinkingConfig: raciocinio } : {}),
              },
            }),
          },
        );
      } catch {
        console.error(`Gemini (${modelo}) passou do tempo.`);
        ultimoErro = new ErroProvedorIa(504, "A IA demorou demais.");
        continue;
      }
      if (!resposta.ok) {
        const detalhe = await resposta.text();
        console.error(`Erro do Gemini (${modelo}):`, resposta.status, detalhe.slice(0, 500));
        ultimoErro = new ErroProvedorIa(resposta.status, `A IA retornou erro ${resposta.status}.`);
        continue;
      }
      const dados = await resposta.json();
      const partes: { text?: string; thought?: boolean }[] =
        dados.candidates?.[0]?.content?.parts ?? [];
      const texto = partes
        .filter((p) => !p.thought && p.text)
        .map((p) => p.text)
        .join("");
      if (texto) return texto;
      ultimoErro = new ErroProvedorIa(502, "A IA não devolveu conteúdo.");
    }
    throw ultimoErro ?? new ErroProvedorIa(502, "A IA não respondeu.");
  };
}

export const MODELO_ANTHROPIC_PADRAO = "claude-sonnet-5-5";

export function provedorAnthropic(chave: string, modelo: string): ProvedorIa {
  return async (sistema, usuario) => {
    const resposta = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": chave,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: modelo,
        max_tokens: 8000,
        system: sistema,
        messages: [{ role: "user", content: usuario }],
      }),
    });
    if (!resposta.ok) {
      console.error("Erro da API Anthropic:", resposta.status, await resposta.text());
      throw new ErroProvedorIa(resposta.status, `A IA retornou erro ${resposta.status}.`);
    }
    const dados = await resposta.json();
    return (dados.content ?? [])
      .filter((b: { type: string }) => b.type === "text")
      .map((b: { text: string }) => b.text)
      .join("");
  };
}

/** O provedor configurado no ambiente (o Gemini tem prioridade), ou null sem nenhuma chave. */
export function provedorDoAmbiente(
  env: Record<string, string | undefined> = process.env,
): ProvedorIa | null {
  if (env.GEMINI_API_KEY)
    return provedorGemini(env.GEMINI_API_KEY, modelosGemini(env.GEMINI_MODEL));
  if (env.ANTHROPIC_API_KEY)
    return provedorAnthropic(env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL || MODELO_ANTHROPIC_PADRAO);
  return null;
}
