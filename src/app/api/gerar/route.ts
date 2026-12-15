import { NextResponse } from "next/server";
import {
  LIMITE_CORPO_BYTES,
  LimitadorJanela,
  inteiroDoAmbiente,
  ipDaRequisicao,
  tokenDoCabecalho,
  validarPedido,
  type AlvoIa,
} from "@/lib/limiteIa";
import { normalizarConexoes, normalizarNo } from "@/lib/mapa";
import { normalizarResumo } from "@/lib/resumo";
import { liberarIa, supabaseNoServidor } from "./acesso";

export const runtime = "nodejs";
export const maxDuration = 60;

type Alvo = AlvoIa;

// antes de tocar no Supabase ou na IA (e único limite quando não há Supabase): chamadas por IP a cada 10 minutos (por instância)
const limitePorIp = new LimitadorJanela(
  inteiroDoAmbiente(process.env.IA_LIMITE_POR_IP, 40),
  10 * 60_000,
);

const INSTRUCOES_CARTOES = `Você é especialista em aprendizagem e em repetição espaçada, e segue as 20 regras de formulação de conhecimento de Piotr Wozniak (SuperMemo). Crie flashcards em português do Brasil para {PUBLICO}, a partir do material de estudo.
Responda APENAS com um JSON válido, sem markdown: { "cartoes": [ { "contexto": "tema curto", "frente": "pergunta", "verso": "resposta" } ] }
Regras:
- Até {QTD} cartões, cerca de um por ideia importante, cobrindo o material inteiro.
- A frente é SEMPRE uma pergunta completa e específica, com uma única resposta certa. Nunca um termo solto ("Classificação") nem perguntas vagas ("Fale sobre…").
- "contexto": o tema ou a seção, em até 6 palavras, para a pergunta não ficar ambígua.
- Informação mínima: cada cartão cobra UMA ideia. A resposta começa com o essencial em até 15 palavras; se precisar, uma linha em branco e no máximo uma frase de explicação.
- Varie os formatos: definição ("O que é…?"), causa e consequência ("Por que…?"), comparação ("Qual a diferença entre X e Y?"), aplicação ("Em que situação se usa…?"), números, prazos e datas ("Quantas…?", "Qual o prazo…?") e lacuna ("Complete: …_____…").
- Listas: prefira um cartão por item; se for uma lista curta, diga a quantidade ("Quais são os 3…?").
- Um fato por cartão: não pergunte dois valores juntos ("respectivamente"); faça dois cartões.
- A resposta traz a informação em si, nunca só o nome da regra ("Devido ao teorema X" é circular: diga o que o teorema afirma).
- Evite perguntas de sim/não, óbvias ou que só funcionam com alternativas.
- Preserve números, siglas e nomes exatamente. Use somente o material.`;

const INSTRUCOES_RESUMO = `Você é especialista em didática e prepara resumos de estudo em português do Brasil para {PUBLICO}.
Faça um RESUMO DE ESTUDO do material. Responda APENAS com um JSON válido, sem markdown, no formato:
{
  "visaoGeral": "3 a 5 frases: do que trata o material e quais são as ideias centrais",
  "secoes": [ { "titulo": "...", "destaque": "a ideia mais importante da seção, em uma frase", "pontos": ["...", "..."] } ],
  "conceitos": [ { "termo": "...", "definicao": "..." } ],
  "atencao": ["pegadinhas, exceções, erros comuns e o que costuma cair em prova"],
  "revisao": ["perguntas curtas de autoteste"]
}
Tamanho: {TAMANHO}.
Regras:
- Siga a ordem lógica do material e cubra TODO o conteúdo, inclusive o fim do texto; não repita a mesma ideia em seções diferentes.
- Cada ponto é uma frase completa, clara e autossuficiente (até 30 palavras), escrita com suas palavras: não copie parágrafos inteiros.
- Preserve exatamente números, prazos, datas, siglas, nomes e artigos de lei.
- "conceitos": os termos centrais do material, com definição de uma frase. "atencao": 2 a 6 itens. "revisao": 3 a 6 perguntas.
Use somente informações presentes no texto; não invente conteúdo.`;

const TAMANHOS_IA = {
  curto: "curto, cerca de 1 página: 3 a 5 seções com 2 a 4 pontos cada e 5 a 8 conceitos",
  medio: "médio, 2 a 3 páginas: 4 a 7 seções com 3 a 6 pontos cada e 8 a 12 conceitos",
  detalhado:
    "detalhado: 5 a 10 seções com 4 a 8 pontos cada (inclua exemplos do material) e 10 a 15 conceitos",
} as const;

const INSTRUCOES_MAPA = `Você é especialista em aprendizagem e em mapas conceituais (Novak) e prepara material de estudo em português do Brasil para {PUBLICO}.
Construa um mapa mental do material. Responda APENAS com um JSON válido, sem markdown, no formato:
{
  "resumo": "2 a 3 frases: do que trata o material e qual a ideia mais importante",
  "mapa": { "texto": "tema central", "filhos": [ { "texto": "...", "tipo": "...", "detalhe": "...", "filhos": [ ... ] } ] },
  "conexoes": [ { "de": "texto exato de um nó", "para": "texto exato de outro nó", "rotulo": "verbo curto" } ]
}
Estrutura:
- 4 a 8 ramos principais, que não se sobreponham e que juntos cubram TODO o material, inclusive o fim do texto. Ordene do fundamental ao avançado: conceitos base, funcionamento, classificações e tipos, aplicações, cuidados e exceções.
- Profundidade de 3 a 4 níveis abaixo do tema central onde o conteúdo permitir; cada ramo principal com 3 a 6 filhos.
- Cada nó é UMA ideia atômica em até 8 palavras (palavras-chave, não frases longas). Não repita no filho o texto do pai.
- "tipo" (só quando se aplica): "definicao", "exemplo", "processo" (etapas, com os filhos na ordem), "comparacao", "atencao" (exceções, pegadinhas, erros comuns, o que costuma cair em prova), "formula", "dado" (números, prazos, datas).
- "detalhe" (1 a 2 frases) nos nós importantes: a explicação ou o trecho do material que justifica o nó.
- Marque com "atencao" pelo menos 2 pontos que costumam gerar confusão.
- "conexoes": 2 a 6 relações entre nós de ramos DIFERENTES ("depende de", "é exemplo de", "contrasta com", "causa"…), com o texto exato dos nós.
Use somente informações presentes no texto; não invente conteúdo.`;

const INSTRUCOES_QUESTOES = `Você é um professor que prepara material de estudo em português do Brasil para {PUBLICO}.
A partir do texto de um material de estudo, responda APENAS com um JSON válido, sem markdown, no formato:
{ "questoes": [ { "tipo": "...", "nivel": "facil|medio|dificil", "enunciado": "...", "alternativas": ["...", "...", "...", "..."], "correta": 0, "explicacao": "..." } ] }
Regras (exatamente {QTD} questões, no estilo {ESTILO}):
- Misture os tipos: "definicao" (qual a definição de X), "conceito" (a descrição corresponde a qual conceito), "certo-errado" (alternativas exatamente ["Certo", "Errado"]), "afirmativas" (I, II e III no enunciado; alternativas como "Apenas I e III"), "exceto" (todas corretas menos uma), "numerica" (prazos, valores, percentuais) e "aplicacao" (situação-problema curta que exige aplicar o conceito). Use pelo menos 4 tipos diferentes.
- Distribua as questões por todas as partes do texto, não só pelo começo; não repita o mesmo trecho em duas questões.
- Níveis: cerca de 30% fácil, 50% médio, 20% difícil.
- Distratores plausíveis e do mesmo assunto (conceitos vizinhos, erros comuns, valores próximos), com tamanho e estrutura parecidos com a correta. Nunca use "todas as anteriores", "nenhuma das anteriores" nem alternativas absurdas.
- Enunciados autossuficientes e sem pistas gramaticais que entreguem a resposta.
- "correta" é o índice da alternativa certa; distribua a posição da correta de forma equilibrada.
- Explicação de 1 a 3 frases: por que a correta está certa, citando o conteúdo, e o erro do distrator mais tentador.
Use somente informações presentes no texto.`;

/**
 * Modelos do Gemini em ordem de preferência; se um falhar (cota 429, sobrecarga 503) ou demorar, tenta o próximo.
 * O 3.5 Flash é o melhor equilíbrio (~10 s por mapa); o 3.8 Flash é mais profundo, mas passa de 60 s.
 */
const MODELOS_GEMINI = (
  process.env.GEMINI_MODEL || "gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3.8-flash"
)
  .split(",")
  .map((m) => m.trim());

// pouco "raciocínio": a tarefa é organizar o texto, e a função tem tempo limitado na Vercel
function configRaciocinio(modelo: string) {
  if (/^gemini-2\.5/.test(modelo)) return { thinkingBudget: modelo.includes("pro") ? 128 : 0 };
  if (/^gemini-3/.test(modelo)) return { thinkingLevel: "low" };
  return undefined;
}

class ErroIa extends Error {
  constructor(
    public status: number,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

// a Vercel encerra a função aos 60 s; cada tentativa só usa o tempo que sobra até este prazo
const PRAZO_MS = 52_000;

async function gerarComGemini(chave: string, sistema: string, usuario: string): Promise<string> {
  let ultimoErro: ErroIa | null = null;
  const inicio = Date.now();
  for (const modelo of MODELOS_GEMINI) {
    const resta = PRAZO_MS - (Date.now() - inicio);
    if (resta < 5_000) break;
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
              ...(configRaciocinio(modelo) ? { thinkingConfig: configRaciocinio(modelo) } : {}),
            },
          }),
        },
      );
    } catch {
      console.error(`Gemini (${modelo}) passou do tempo.`);
      ultimoErro = new ErroIa(504, "A IA demorou demais.");
      continue;
    }
    if (!resposta.ok) {
      const detalhe = await resposta.text();
      console.error(`Erro do Gemini (${modelo}):`, resposta.status, detalhe.slice(0, 500));
      ultimoErro = new ErroIa(resposta.status, `A IA retornou erro ${resposta.status}.`);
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
    return NextResponse.json(
      { erro: "IA não configurada (defina GEMINI_API_KEY ou ANTHROPIC_API_KEY)." },
      { status: 501 },
    );
  }

  const porIp = limitePorIp.tentar(ipDaRequisicao(req.headers), Date.now());
  if (!porIp.permitido) {
    return NextResponse.json(
      { erro: "Muitas requisições. Tente de novo daqui a pouco." },
      { status: 429, headers: { "retry-after": String(Math.ceil(porIp.tentarEmMs / 1000)) } },
    );
  }

  // com Supabase a IA exige login; sem ele (projeto rodando só com a chave de IA), não há contas
  const token = tokenDoCabecalho(req.headers.get("authorization"));
  if (!token && supabaseNoServidor()) {
    return NextResponse.json({ erro: "Entre na sua conta para usar a IA." }, { status: 401 });
  }

  if (Number(req.headers.get("content-length")) > LIMITE_CORPO_BYTES) {
    return NextResponse.json({ erro: "Requisição grande demais." }, { status: 413 });
  }
  let corpo: unknown;
  try {
    const bruto = await req.text();
    if (new TextEncoder().encode(bruto).length > LIMITE_CORPO_BYTES) {
      return NextResponse.json({ erro: "Requisição grande demais." }, { status: 413 });
    }
    corpo = JSON.parse(bruto);
  } catch {
    return NextResponse.json({ erro: "Requisição inválida." }, { status: 400 });
  }
  const validacao = validarPedido(corpo);
  if (!validacao.ok) {
    return NextResponse.json({ erro: validacao.erro }, { status: validacao.status });
  }
  const { texto, titulo, quantidade, modo, alvo, tamanho } = validacao.pedido;

  // só conta o uso depois de validar o pedido (pedido inválido não gasta o limite)
  const acesso = await liberarIa(token, alvo);
  if (!acesso.ok) {
    return NextResponse.json(
      { erro: acesso.erro, limite: acesso.motivo },
      { status: acesso.status },
    );
  }

  const estilo =
    modo === "concurseiro"
      ? "de bancas de concurso (FGV, CESPE/Cebraspe, FCC), cobrando detalhes e pegadinhas comuns"
      : "de provas universitárias, priorizando compreensão de conceitos";
  const publico =
    modo === "concurseiro"
      ? "concurseiros (dê ênfase ao que as bancas costumam cobrar)"
      : "universitários (dê ênfase à compreensão dos conceitos)";
  const instrucoes: Record<Alvo, string> = {
    mapa: INSTRUCOES_MAPA,
    resumo: INSTRUCOES_RESUMO,
    questoes: INSTRUCOES_QUESTOES,
    cartoes: INSTRUCOES_CARTOES,
  };
  const sistema = instrucoes[alvo]
    .replace("{TAMANHO}", TAMANHOS_IA[tamanho])
    .replace("{PUBLICO}", publico)
    .replace(
      "{QTD}",
      String(
        alvo === "cartoes" ? Math.min(40, Math.max(8, Math.round(texto.length / 220))) : quantidade,
      ),
    )
    .replace("{ESTILO}", estilo);
  const usuario = `Título do material: ${titulo}

Texto:
${texto}`;

  let saida: string;
  try {
    saida = chaveGemini
      ? await gerarComGemini(chaveGemini, sistema, usuario)
      : await gerarComAnthropic(chaveAnthropic!, sistema, usuario);
  } catch (e) {
    const status = e instanceof ErroIa && e.status === 429 ? 429 : 502;
    return NextResponse.json({ erro: e instanceof Error ? e.message : "Falha na IA." }, { status });
  }

  try {
    const inicio = saida.indexOf("{");
    const fim = saida.lastIndexOf("}");
    const json = JSON.parse(saida.slice(inicio, fim + 1));
    if (alvo === "questoes")
      return NextResponse.json({ questoes: Array.isArray(json.questoes) ? json.questoes : [] });
    if (alvo === "cartoes") return NextResponse.json({ cartoes: normalizarCartoes(json.cartoes) });
    if (alvo === "resumo") {
      const resumo = normalizarResumo(json, titulo, tamanho);
      if (!resumo) throw new Error("resumo vazio");
      return NextResponse.json({ resumo });
    }
    // o mapa é validado aqui: textos limitados, tipos válidos, conexões só entre nós que existem
    const mapa = normalizarNo(json.mapa);
    if (!mapa?.filhos?.length) throw new Error("mapa vazio");
    const resumo = typeof json.resumo === "string" ? json.resumo.trim().slice(0, 800) : undefined;
    return NextResponse.json({ mapa, resumo, conexoes: normalizarConexoes(json.conexoes, mapa) });
  } catch {
    return NextResponse.json(
      { erro: "Não foi possível interpretar a resposta da IA." },
      { status: 502 },
    );
  }
}

/** Cartões da IA: textos limitados e frente que seja de fato uma pergunta (ou lacuna). */
function normalizarCartoes(entrada: unknown) {
  if (!Array.isArray(entrada)) return [];
  const txt = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  return entrada
    .map((c) => {
      const r = (c ?? {}) as Record<string, unknown>;
      return {
        contexto: txt(r.contexto, 80) || undefined,
        frente: txt(r.frente, 400),
        verso: txt(r.verso, 800),
      };
    })
    .filter((c) => c.frente && c.verso && (/[?]s*$/.test(c.frente) || /_{3,}/.test(c.frente)))
    .slice(0, 40);
}
