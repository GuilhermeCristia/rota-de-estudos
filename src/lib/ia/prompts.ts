import type { PedidoIa } from "@/lib/limiteIa";

/*
 * Instruções enviadas à IA para cada alvo. A rota só escolhe o provedor; o que se pede
 * (formato do JSON, regras de qualidade, público e tamanho) fica aqui.
 */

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

const INSTRUCOES: Record<PedidoIa["alvo"], string> = {
  mapa: INSTRUCOES_MAPA,
  resumo: INSTRUCOES_RESUMO,
  questoes: INSTRUCOES_QUESTOES,
  cartoes: INSTRUCOES_CARTOES,
};

/** Cartões: cerca de um a cada 220 caracteres de material, entre 8 e 40. */
export function quantidadeDeCartoes(texto: string) {
  return Math.min(40, Math.max(8, Math.round(texto.length / 220)));
}

/** Mensagens de sistema e de usuário para um pedido já validado. */
export function montarPrompt(pedido: PedidoIa): { sistema: string; usuario: string } {
  const { alvo, modo, texto, titulo, quantidade, tamanho } = pedido;
  const estilo =
    modo === "concurseiro"
      ? "de bancas de concurso (FGV, CESPE/Cebraspe, FCC), cobrando detalhes e pegadinhas comuns"
      : "de provas universitárias, priorizando compreensão de conceitos";
  const publico =
    modo === "concurseiro"
      ? "concurseiros (dê ênfase ao que as bancas costumam cobrar)"
      : "universitários (dê ênfase à compreensão dos conceitos)";
  const sistema = INSTRUCOES[alvo]
    .replace("{TAMANHO}", TAMANHOS_IA[tamanho])
    .replace("{PUBLICO}", publico)
    .replace("{QTD}", String(alvo === "cartoes" ? quantidadeDeCartoes(texto) : quantidade))
    .replace("{ESTILO}", estilo);
  const usuario = `Título do material: ${titulo}

Texto:
${texto}`;
  return { sistema, usuario };
}
