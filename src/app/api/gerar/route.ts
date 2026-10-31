import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

const LIMITE_TEXTO = 60000;

const INSTRUCOES = `Você é um professor que prepara material de estudo em português do Brasil, para universitários e concurseiros.
A partir do texto de um material de estudo, responda APENAS com um JSON válido, sem markdown, no formato:
{
  "mapa": { "texto": "tema central", "filhos": [ { "texto": "tópico", "filhos": [ { "texto": "ideia-chave curta" } ] } ] },
  "questoes": [ { "tipo": "...", "nivel": "facil|medio|dificil", "enunciado": "...", "alternativas": ["...", "...", "...", "..."], "correta": 0, "explicacao": "..." } ]
}
Regras do mapa: 4 a 8 tópicos principais, cada um com 2 a 5 filhos; textos curtos (até 80 caracteres); até 3 níveis.
Regras das questões (exatamente {QTD}, no estilo {ESTILO}):
- Misture os tipos: "definicao" (qual a definição de X), "conceito" (a descrição corresponde a qual conceito), "certo-errado" (alternativas exatamente ["Certo", "Errado"]), "afirmativas" (I, II e III no enunciado; alternativas como "Apenas I e III"), "exceto" (todas corretas menos uma), "numerica" (prazos, valores, percentuais) e "aplicacao" (situação-problema curta que exige aplicar o conceito). Use pelo menos 4 tipos diferentes.
- Distribua as questões por todas as partes do texto, não só pelo começo; não repita o mesmo trecho em duas questões.
- Níveis: cerca de 30% fácil, 50% médio, 20% difícil.
- Distratores plausíveis e do mesmo assunto (conceitos vizinhos, erros comuns, valores próximos), com tamanho e estrutura parecidos com a correta. Nunca use "todas as anteriores", "nenhuma das anteriores" nem alternativas absurdas.
- Enunciados autossuficientes e sem pistas gramaticais que entreguem a resposta.
- "correta" é o índice da alternativa certa; distribua a posição da correta de forma equilibrada.
- Explicação de 1 a 3 frases: por que a correta está certa, citando o conteúdo, e o erro do distrator mais tentador.
Use somente informações presentes no texto.`;

/** Modelos do Gemini em ordem de preferência; se um esgotar a cota gratuita (429) ou falhar, tenta o próximo. */
const MODELOS_GEMINI = (process.env.GEMINI_MODEL || "gemini-3.8-flash,gemini-3.5-flash,gemini-3.5-flash-lite").split(",").map((m) => m.trim());

// pouco "raciocínio": a tarefa é organizar o texto, e a função tem tempo limitado na Vercel
function configRaciocinio(modelo: string) {
  if (/^gemini-2.5/.test(modelo)) return { thinkingBudget: modelo.includes("pro") ? 128 : 0 };
  if (/^gemini-3/.test(modelo)) return { thinkingLevel: "low" };
  return undefined;
}

class ErroIa extends Error {
  constructor(public status: number, mensagem: string) {
    super(mensagem);
  }
}

async function gerarComGemini(chave: string, sistema: string, usuario: string): Promise<string> {
  let ultimoErro: ErroIa | null = null;
  for (const modelo of MODELOS_GEMINI) {
    const resposta = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": chave },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sistema }] },
        contents: [{ role: "user", parts: [{ text: usuario }] }],
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 16000,
          temperature: 0.7,
          ...(configRaciocinio(modelo) ? { thinkingConfig: configRaciocinio(modelo) } : {}),
        },
      }),
    });
    if (!resposta.ok) {
      const detalhe = await resposta.text();
      console.error(`Erro do Gemini (${modelo}):`, resposta.status, detalhe.slice(0, 500));
      ultimoErro = new ErroIa(resposta.status, `A IA retornou erro ${resposta.status}.`);
      continue;
    }
    const dados = await resposta.json();
    const partes: { text?: string; thought?: boolean }[] = dados.candidates?.[0]?.content?.parts ?? [];
    const texto = partes.filter((p) => !p.thought && p.text).map((p) => p.text).join("");
    if (texto) return texto;
    ultimoErro = new ErroIa(502, "A IA não devolveu conteúdo.");
  }
  throw ultimoErro ?? new ErroIa(502, "A IA não respondeu.");
}

async function gerarComAnthropic(chave: string, sistema: string, usuario: string): Promise<string> {
  const resposta = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": chave,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5",
      max_tokens: 8000,
      system: sistema,
      messages: [{ role: "user", content: usuario }],
    }),
  });
  if (!resposta.ok) {
    console.error("Erro da API Anthropic:", resposta.status, await resposta.text());
    throw new ErroIa(resposta.status, `A IA retornou erro ${resposta.status}.`);
  }
  const dados = await resposta.json();
  return (dados.content ?? [])
    .filter((b: { type: string }) => b.type === "text")
    .map((b: { text: string }) => b.text)
    .join("");
}

export async function POST(req: Request) {
  const chaveGemini = process.env.GEMINI_API_KEY;
  const chaveAnthropic = process.env.ANTHROPIC_API_KEY;
  if (!chaveGemini && !chaveAnthropic) {
    return NextResponse.json({ erro: "IA não configurada (defina GEMINI_API_KEY ou ANTHROPIC_API_KEY)." }, { status: 501 });
  }

  let corpo: { texto?: string; titulo?: string; quantidade?: number; modo?: string };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }
  const texto = (corpo.texto ?? "").slice(0, LIMITE_TEXTO);
  if (texto.trim().length < 200) {
    return NextResponse.json({ erro: "Texto muito curto para gerar o material." }, { status: 400 });
  }
  const quantidade = Math.min(Math.max(Number(corpo.quantidade) || 10, 3), 20);
  const estilo =
    corpo.modo === "concurseiro"
      ? "de bancas de concurso (FGV, CESPE/Cebraspe, FCC), cobrando detalhes e pegadinhas comuns"
      : "de provas universitárias, priorizando compreensão de conceitos";
  const sistema = INSTRUCOES.replace("{QTD}", String(quantidade)).replace("{ESTILO}", estilo);
  const usuario = `Título do material: ${corpo.titulo ?? "Material"}

Texto:
${texto}`;

  let saida: string;
  try {
    saida = chaveGemini ? await gerarComGemini(chaveGemini, sistema, usuario) : await gerarComAnthropic(chaveAnthropic!, sistema, usuario);
  } catch (e) {
    const status = e instanceof ErroIa && e.status === 429 ? 429 : 502;
    return NextResponse.json({ erro: e instanceof Error ? e.message : "Falha na IA." }, { status });
  }

  try {
    const inicio = saida.indexOf("{");
    const fim = saida.lastIndexOf("}");
    const json = JSON.parse(saida.slice(inicio, fim + 1));
    return NextResponse.json(json);
  } catch {
    return NextResponse.json({ erro: "Não foi possível interpretar a resposta da IA." }, { status: 502 });
  }
}
