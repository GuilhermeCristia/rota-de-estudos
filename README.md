# Rota de Estudos

[![CI](https://github.com/GuilhermeCristia/plano-de-estudos/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/GuilhermeCristia/plano-de-estudos/actions/workflows/ci.yml)

Criei o Rota de Estudos para organizar meus estudos num lugar só: montar o plano da semana, transformar PDFs e apostilas em mapas mentais, questionários e resumos, revisar com flashcards e acompanhar se estou evoluindo. Fiz pensando em dois públicos que conheço bem, **universitários** (várias disciplinas, cada uma com as suas provas) e **concurseiros** (um edital e uma prova).

O código é aberto sob a licença MIT. Pode usar à vontade, só peço que mantenha o crédito (detalhes em [Licença e créditos](#licença-e-créditos)).

## O que dá para fazer

- **Plano de estudos**: você cadastra o perfil (faculdade ou concurso), as matérias com peso, os dias disponíveis e a meta de horas da semana. O cronograma sai montado, e matérias com prova nos próximos 14 dias ganham mais tempo.
- **Sessões de estudo**: um cronômetro no estilo pomodoro (25 minutos) ou o registro manual do tempo estudado em cada matéria.
- **Mapa mental a partir de um PDF**: o PDF é lido no próprio navegador (pdf.js) e vira um mapa mental interativo, que dá para editar, ver como lista (bom para leitor de tela) e exportar em SVG.
- **Questionários**: gerados do mesmo material ou escritos à mão, com correção, explicação e revisão dos erros.
- **Resumos**: curto, médio ou detalhado, com visão geral, conceitos, pegadinhas e perguntas de revisão.
- **Flashcards com repetição espaçada**: cartões feitos a partir dos mapas, questionários e resumos, revisados em caixas de Leitner.
- **Mini games**: Ligue os pares, Certo ou Errado relâmpago, Monte o mapa e quatro jogos em pixel art (Masmorra do Saber, Corrida das Certas, Defesa da Biblioteca e Horta da Memória), todos com perguntas do seu próprio material.
- **Página de cada matéria**: PDFs de apoio, anotações e as próximas provas.
- **Índice de evolução** (0 a 100): soma constância (35%), meta semanal de horas (30%) e acertos em questionários e jogos (35%), com gráficos por semana e por matéria.
- **Acessibilidade**: fonte Atkinson Hyperlegible, ajuste do tamanho do texto, tema escuro, alto contraste, navegação por teclado, link "pular para o conteúdo", `aria-live` nas respostas e tabelas como alternativa aos gráficos.

Tudo isso funciona sem conta e sem IA. Os mapas, questões, resumos e cartões saem de um gerador local, que lê títulos, definições, listas e frases-chave do texto. Com uma chave de IA, o material fica mais elaborado. Com o Supabase, os dados vão para a nuvem e passam a acompanhar o login.

## Stack

Next.js 15 (App Router), TypeScript, Tailwind CSS 4, Supabase (login e banco, opcional), IA opcional (Gemini ou Anthropic) e Vitest nos testes.

## Rodando localmente

Preciso só do Node (uso a versão 24, que está no `.nvmrc`):

```bash
npm install
npm run dev
```

Sem nenhuma variável de ambiente o site abre em **modo local**: os dados ficam no `localStorage` do navegador, e todo o material sai do gerador local. É assim que roda o site público: não tem IA nem contas (o porquê está em [`docs/adr/0002`](docs/adr/0002-modo-local-padrao.md)).

## Rodando com as suas próprias chaves

Se quiser IA ou login com dados na nuvem, rode a sua cópia com as suas chaves. Cada parte é opcional e independente das outras.

### 1. Clone e configure

```bash
git clone <url-do-seu-fork-ou-deste-repositório>
cd plano-de-estudos
npm install
cp .env.example .env.local
```

Em `.env.local`, preencha só o que for usar. Esse arquivo não vai para o Git.

### 2. Banco e contas (Supabase)

1. Crie um projeto em https://supabase.com.
2. No **SQL Editor**, rode o [`supabase/schema.sql`](supabase/schema.sql) **inteiro**. Ele cria a tabela `registros` (com RLS) e, no fim, a tabela `uso_ia` e a função `registrar_uso_ia`, que limitam o uso da IA. Se essa última parte faltar, com o Supabase configurado a IA fica bloqueada (responde 503) em vez de rodar sem limite. Fiz assim de propósito ([`docs/adr/0003`](docs/adr/0003-ia-bloqueada-sem-schema.md)).
3. Em **Project Settings → API**, copie a URL e a chave `anon` para `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Em **Authentication → URL Configuration**, coloque a URL do seu site em _Site URL_ (`http://localhost:3000` enquanto estiver desenvolvendo).

### 3. IA

- **Gemini**, que tem plano gratuito e é o padrão do projeto: crie uma chave no [Google AI Studio](https://aistudio.google.com) (**Get API key**) e coloque em `GEMINI_API_KEY`. `GEMINI_MODEL` aceita uma lista de modelos em ordem de preferência; se um falhar ou demorar, o próximo é tentado.
- **Anthropic**, como alternativa: crie uma chave em https://console.anthropic.com e coloque em `ANTHROPIC_API_KEY` (e, se quiser, `ANTHROPIC_MODEL`).

Se as duas chaves estiverem definidas, o Gemini é usado. Com a chave, a página Gerar mostra a opção **Usar IA**, que gera mapas mais completos e questões no estilo de banca (concurseiro) ou de prova da faculdade (universitário). Se a IA falhar, o site volta sozinho para o gerador local.

Como a rota `/api/gerar` se protege:

- **Com Supabase**: a IA exige login (token da sessão em `Authorization: Bearer …`, ou 401) e cada chamada é registrada em `uso_ia`. O padrão é 30 chamadas por usuário e 300 no total por hora, ajustáveis com `IA_LIMITE_POR_HORA` e `IA_LIMITE_GLOBAL_POR_HORA`.
- **Sem Supabase**, só com a chave de IA: não há contas, então a IA funciona sem login. Serve bem para uso pessoal. Se publicar assim, qualquer visitante gasta a sua cota, e o único freio é o limite por IP.
- **Sempre**: limite em memória por IP (`IA_LIMITE_POR_IP`, padrão de 40 a cada 10 minutos), validação do pedido, texto limitado a 150 mil caracteres e a resposta da IA conferida antes de chegar ao navegador.
- **Sem chave de IA**: a rota responde 501 e o site usa o gerador local, sem mostrar erro.

### 4. Deploy na Vercel

1. Faça um fork e importe em https://vercel.com/new.
2. Copie as variáveis do seu `.env.local` para **Settings → Environment Variables**.
3. Faça o deploy. A cada `git push` na `main` a Vercel publica de novo. Se usar Supabase, troque a _Site URL_ pelo endereço da Vercel.

## Scripts

```bash
npm run dev           # servidor de desenvolvimento
npm run build         # build de produção (funciona sem nenhuma variável de ambiente)
npm run lint          # ESLint
npm run lint:fix      # corrige o que der automaticamente
npm run format        # formata tudo com Prettier (inclusive a ordem das classes do Tailwind)
npm run format:check  # só confere a formatação
npm run typecheck     # tsc --noEmit
npm run test          # testes (Vitest), uma vez
npm run test:watch    # testes em modo observação
```

A configuração fica em `eslint.config.mjs`, `.prettierrc` e `.editorconfig`, e o `.gitattributes` fixa os finais de linha em LF. O `npm install` também instala um hook de pre-commit (simple-git-hooks + lint-staged) que só passa o Prettier nos arquivos em stage. Para pular o hook uma vez: `SKIP_SIMPLE_GIT_HOOKS=1 git commit …`.

### Testes

Os testes cobrem as regras puras de `src/lib`: os geradores locais de questões, mapas, resumos e cartões, o cronograma, o índice de evolução, o painel, os jogos e a Masmorra. Também cobrem o `store` no modo local e a rota `/api/gerar` (com e sem Supabase, provedores, prompts e a leitura da resposta da IA). Ficam ao lado do código e rodam em Node, sem navegador nem rede. Os textos de exemplo estão em `src/test/fixtures.ts`, e os construtores de dados (perfil, matéria, registro, datas) em `src/test/dados.ts`.

Funções que dependem da data recebem `hoje` por parâmetro, e a Masmorra recebe o `rng`. Nos testes, passe uma data fixa e um gerador previsível (por exemplo, `() => 0.9`) em vez de mexer no relógio. Para rodar um arquivo só: `npx vitest run src/lib/questoes.test.ts`. Testes marcados com `it.fails` documentam bugs conhecidos que ainda não corrigi: quando o bug for corrigido, o teste passa a "falhar", e aí basta trocar `it.fails` por `it`.

## Contribuindo

Sugestões e PRs são bem-vindos. Algumas convenções que sigo no projeto:

- Textos da interface e nomes no código em português, com o vocabulário do [`GLOSSARY.md`](GLOSSARY.md). Decisões difíceis de reverter ficam registradas em [`docs/adr/`](docs/adr/).
- `src/lib/` guarda as regras puras (com testes ao lado) **e** os adaptadores do navegador: `store/` (com os hooks `useColecao` e `usePerfil`), `pdf.ts` (pdf.js), `anexos.ts` (IndexedDB e Storage), `pixel.ts` (canvas e áudio) e `sprites.ts` (arte). Os testes cobrem as regras puras. Componentes e hooks de tela ficam em `src/components/`.
- Toda leitura e gravação de dados passa por `src/lib/store`: Supabase com login, `localStorage` no modo local, com um adaptador para cada (`store/local.ts` e `store/supabase.ts`). Campos já gravados não mudam de nome sem uma migração ([`docs/adr/0004`](docs/adr/0004-legado-lido-na-leitura.md)).
- Cores sempre pelos tokens CSS de `src/app/globals.css` (`bg-papel`, `text-tinta`, `bg-destaque`…), com contraste mínimo de 4,5:1 nos temas claro e escuro. A única exceção são os gradientes de marca da página inicial (`ChamadaFinal.tsx` e os ícones de `src/app/page.tsx`), que usam hex direto de propósito: são as cores da marca e não mudam com o tema.
- O hover nunca desloca o próprio elemento, porque um `translate` no alvo entra em loop com o mouse na borda. Use sombra, `scale` ou `group-hover` num filho.
- O menu completo do cabeçalho só aparece a partir de `xl` (1280 px). Ao adicionar links, confira a largura em ~1060 px e em ~1300 px.
- O CI (`.github/workflows/ci.yml`) roda lint, formatação, tipos, testes e build em cada PR, sem segredos, porque o app compila no modo local.

## Estrutura

O que não dá para ver só listando as pastas:

- Páginas e rotas de API ficam em `src/app/` (App Router). A rota `/api/gerar` só protege, valida e responde; os prompts, os provedores de IA e a leitura da resposta ficam em `src/lib/ia/`.
- A leitura do material (frases, definições, listas) fica em `src/lib/material/`, e os geradores locais (`questoes/`, `mapa.ts`, `resumo.ts`, `cartoes.ts`) dependem dela.
- Os hooks com estado ficam ao lado dos componentes, em `src/components/**/use*.ts`.
- O banco é o `supabase/schema.sql`: uma tabela única `registros` com `tipo` e `dados` em JSON ([`docs/adr/0001`](docs/adr/0001-tabela-unica-registros.md)).

## Licença e créditos

O Rota de Estudos é código aberto, distribuído sob a [licença MIT](LICENSE).

**O que você pode fazer, de graça:** usar, copiar, modificar, juntar com outros projetos, publicar, distribuir, sublicenciar e até vender ou usar comercialmente.

**A única condição (exigida pela MIT):** manter o aviso de copyright e o texto da licença em qualquer cópia ou parte substancial do código. Na prática, deixe os arquivos [`LICENSE`](LICENSE) e [`NOTICE`](NOTICE) junto do código.

**Um pedido meu:** se fizer um projeto a partir deste, coloque um crédito visível com a frase "Baseado no Rota de Estudos, de Guilherme Cristian" e um link para este repositório, no README e, se der, no rodapé ou na página "Sobre" do app. Isso é um pedido, não uma obrigação legal; a obrigação é manter o aviso e a licença.

Exemplo pronto para copiar (Markdown):

```markdown
Baseado no [Rota de Estudos](https://github.com/GuilhermeCristia/plano-de-estudos), de [Guilherme Cristian](https://github.com/GuilhermeCristia). Licença MIT.
```

<details>
<summary>Tradução resumida da licença MIT</summary>

Copyright (c) 2026 Guilherme Cristian

É concedida permissão, gratuitamente, a qualquer pessoa que obtenha uma cópia deste software e dos arquivos de documentação associados (o "Software"), para lidar com o Software sem restrições, incluindo, sem limitação, os direitos de usar, copiar, modificar, mesclar, publicar, distribuir, sublicenciar e/ou vender cópias do Software, e de permitir que as pessoas a quem o Software é fornecido o façam, desde que respeitada a seguinte condição:

O aviso de copyright acima e este aviso de permissão devem ser incluídos em todas as cópias ou partes substanciais do Software.

O SOFTWARE É FORNECIDO "NO ESTADO EM QUE SE ENCONTRA", SEM GARANTIA DE QUALQUER TIPO. EM NENHUM CASO OS AUTORES OU TITULARES DOS DIREITOS AUTORAIS SERÃO RESPONSÁVEIS POR QUALQUER RECLAMAÇÃO, DANO OU OUTRA RESPONSABILIDADE DECORRENTE DO SOFTWARE OU DO SEU USO.

_Esta tradução é só informativa. Vale o texto original em inglês do arquivo [`LICENSE`](LICENSE)._

</details>

Feito por [Guilherme Cristian](https://github.com/GuilhermeCristia).
