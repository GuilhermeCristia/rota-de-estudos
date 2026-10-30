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

export async function POST(req: Request) {
  const chave = process.env.ANTHROPIC_API_KEY;
  if (!chave) {
    return NextResponse.json({ erro: "IA não configurada (defina ANTHROPIC_API_KEY)." }, { status: 501 });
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
      system: INSTRUCOES.replace("{QTD}", String(quantidade)).replace("{ESTILO}", estilo),
      messages: [
        {
          role: "user",
          content: `Título do material: ${corpo.titulo ?? "Material"}\n\nTexto:\n${texto}`,
        },
      ],
    }),
  });

  if (!resposta.ok) {
    const detalhe = await resposta.text();
    console.error("Erro da API Anthropic:", resposta.status, detalhe);
    return NextResponse.json({ erro: `A IA retornou erro ${resposta.status}.` }, { status: 502 });
  }

  const dados = await resposta.json();
  const saida: string = (dados.content ?? [])
    .filter((b: { type: string }) => b.type === "text")
    .map((b: { text: string }) => b.text)
    .join("");

  try {
    const inicio = saida.indexOf("{");
    const fim = saida.lastIndexOf("}");
    const json = JSON.parse(saida.slice(inicio, fim + 1));
    return NextResponse.json(json);
  } catch {
    return NextResponse.json({ erro: "Não foi possível interpretar a resposta da IA." }, { status: 502 });
  }
}
