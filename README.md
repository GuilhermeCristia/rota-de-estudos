# Rota de Estudos

> Código aberto sob a licença MIT, de **Guilherme Cristian**. Pode usar à vontade, mantendo o crédito: veja [Licença e créditos](#licença-e-créditos).

[![CI](https://github.com/GuilhermeCristia/plano-de-estudos/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/GuilhermeCristia/plano-de-estudos/actions/workflows/ci.yml)

Site de plano de estudos para **universitários e concurseiros**:

- **Plano de estudos**: perfil (faculdade ou concurso), matérias com peso/prioridade, dias disponíveis e meta semanal; o cronograma da semana é montado automaticamente (matérias com prova nos próximos 14 dias ganham prioridade).
- **Mapa mental a partir de PDF**: o PDF é lido no navegador (pdf.js) e vira um mapa mental interativo, com visualização em lista para leitores de tela e exportação em SVG.
- **Questionários**: gerados do mesmo PDF (ou criados manualmente), com correção, explicação e revisão dos erros.
- **Índice de evolução** (0–100): constância (35%) + meta semanal de horas (30%) + acertos nos questionários (35%), com gráficos por semana e por matéria.
- **Acessibilidade**: fonte Atkinson Hyperlegible, ajuste de tamanho do texto, tema escuro, alto contraste, navegação por teclado, link "pular para o conteúdo", `aria-live` nas respostas e tabelas alternativas aos gráficos.

## Licença e créditos

O Rota de Estudos é **código aberto**, criado por [Guilherme Cristian](https://github.com/GuilhermeCristia) e distribuído sob a [licença MIT](LICENSE).

**O que você pode fazer, de graça:** usar, copiar, modificar, juntar com outros projetos, publicar, distribuir, sublicenciar e até vender ou usar comercialmente.

**A única condição (exigida pela MIT):** manter o aviso de copyright e o texto da licença em qualquer cópia ou parte substancial do código. Na prática, deixe os arquivos [`LICENSE`](LICENSE) e [`NOTICE`](NOTICE) junto do código.

**Um pedido do autor:** em projetos derivados, dê crédito visível com a frase "Baseado no Rota de Estudos, de Guilherme Cristian" e um link para este repositório, no README e, se possível, no rodapé ou na página "Sobre" do app. Isso é um pedido, não uma obrigação legal; a obrigação é manter o aviso e a licença.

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

_Esta tradução é apenas informativa. Vale o texto original em inglês do arquivo [`LICENSE`](LICENSE)._

</details>

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (login e banco, opcional) · IA opcional (Gemini ou Anthropic).

## Rodando localmente

```bash
npm install
cp .env.example .env.local   # opcional: login e IA (veja abaixo)
npm run dev
```

Sem nenhuma variável de ambiente o site funciona em **modo local** (dados no `localStorage`) e gera mapas/questões **sem IA**, usando títulos e termos-chave do PDF.

## Qualidade de código

```bash
npm run lint          # ESLint (next/core-web-vitals + typescript)
npm run lint:fix      # corrige o que der automaticamente
npm run format        # formata tudo com Prettier (ordena classes do Tailwind)
npm run format:check  # só confere a formatação
npm run typecheck     # tsc --noEmit
npm run test          # testes automatizados (Vitest), uma vez
npm run test:watch    # testes em modo observação, rodando de novo a cada alteração
```

Configuração em `eslint.config.mjs` (flat config), `.prettierrc` e `.editorconfig`. O `.gitattributes` fixa finais de linha LF.

### Testes

Os testes cobrem a lógica pura de `src/lib` (geradores locais de questões, mapas e resumos, cronograma, índice de evolução, painel, jogos, cartões e regras da Masmorra), o `store` no modo local e o acesso à IA em `/api/gerar` (com e sem Supabase, provedores, prompts e leitura da resposta). Ficam ao lado do código (`src/lib/*.test.ts`, `src/app/api/gerar/*.test.ts`) e rodam em ambiente Node, sem navegador nem rede. Os textos de exemplo usados como material estão em `src/test/fixtures.ts` e os construtores de dados (perfil, matéria, registro, datas) em `src/test/dados.ts`. Configuração em `vitest.config.mts` (alias `@/` igual ao do `tsconfig.json`).

Funções que dependem da data recebem `hoje` por parâmetro e a Masmorra recebe o `rng`: nos testes, passe uma data fixa e um gerador previsível (ex.: `() => 0.9`) em vez de mexer no relógio. Para rodar um arquivo só: `npx vitest run src/lib/questoes.test.ts`. Testes marcados com `it.fails` documentam bugs conhecidos que ainda não foram corrigidos: quando o bug for corrigido, o teste passa a "falhar" e basta trocar `it.fails` por `it`.

## Rodando com suas próprias chaves

O site público roda só em **modo local**: **não tem IA nem contas**. Os dados ficam no navegador de cada pessoa e mapas, questões, resumos e cartões saem do gerador local. Para usar IA ou login com dados na nuvem, rode a sua própria cópia com as suas chaves. Cada parte é opcional e independente.

### 1. Clone e configure

```bash
git clone <url-do-seu-fork-ou-deste-repositório>
cd plano-de-estudos
npm install
cp .env.example .env.local
```

Preencha em `.env.local` só o que for usar (o arquivo não vai para o Git).

### 2. Banco e contas (Supabase, opcional)

1. Crie o seu próprio projeto em https://supabase.com.
2. Em **SQL Editor**, rode [`supabase/schema.sql`](supabase/schema.sql) **inteiro**: ele cria a tabela `registros` (com RLS) e, no fim, a tabela `uso_ia` e a função `registrar_uso_ia`, que limitam o uso da IA. Sem essa parte, com o Supabase configurado, a IA fica bloqueada (responde 503) em vez de rodar sem limite.
3. Em **Project Settings → API**, copie a URL e a chave `anon` para `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Em **Authentication → URL Configuration**, coloque a URL do seu site em _Site URL_ (`http://localhost:3000` no desenvolvimento).

### 3. IA (opcional)

- **Gemini** (tem plano gratuito): crie uma chave no [Google AI Studio](https://aistudio.google.com) (**Get API key**) e coloque em `GEMINI_API_KEY`. `GEMINI_MODEL` aceita uma lista de modelos em ordem de preferência.
- **Anthropic**: crie uma chave em https://console.anthropic.com e coloque em `ANTHROPIC_API_KEY` (e, se quiser, `ANTHROPIC_MODEL`).

O Gemini tem prioridade quando as duas estão definidas. Com a chave, a página Gerar mostra a opção **Usar IA**, que gera mapas mais elaborados e questões no estilo de banca (concurseiro) ou de prova universitária. Se a IA falhar, o site cai automaticamente na geração local.

Como a rota `/api/gerar` se protege:

- **Com Supabase**: a IA exige login (token da sessão em `Authorization: Bearer …`; 401 sem ele) e cada chamada é registrada em `uso_ia`: por padrão 30 chamadas por usuário e 300 no total a cada hora, ajustáveis com `IA_LIMITE_POR_HORA` e `IA_LIMITE_GLOBAL_POR_HORA`.
- **Sem Supabase** (só a chave de IA): não há contas, então a IA funciona sem login. Ideal para uso pessoal; se publicar assim, qualquer visitante gasta a sua cota, limitado só pelo limite por IP abaixo.
- **Sempre**: limite em memória por IP (`IA_LIMITE_POR_IP`, padrão 40 a cada 10 minutos), validação do corpo e texto limitado a 150 mil caracteres.
- **Sem chave de IA**: a rota responde 501 e o site usa o gerador local, sem mostrar erro.

### 4. Deploy próprio na Vercel

1. Faça um fork e importe-o em https://vercel.com/new.
2. Adicione as mesmas variáveis do seu `.env.local` em **Settings → Environment Variables**.
3. Deploy. A cada `git push` na `main` a Vercel publica de novo. Se usar Supabase, atualize a _Site URL_ com o endereço da Vercel.

## Contribuindo

- O `npm install` instala um hook de pre-commit (simple-git-hooks + lint-staged) que só roda o Prettier nos arquivos em stage. Lint, tipos e testes ficam com você (`npm run lint`, `npm run typecheck`, `npm run test`) e com o CI. Para pular o hook numa vez, use `SKIP_SIMPLE_GIT_HOOKS=1 git commit …`.
- O CI (`.github/workflows/ci.yml`) roda lint, formatação, tipos, testes e build em cada PR, sem segredos (o app compila no modo local). Node 24 (`.nvmrc`).
- Textos da interface e nomes no código em português, com o vocabulário do [`GLOSSARY.md`](GLOSSARY.md). Decisões difíceis de reverter ficam em [`docs/adr/`](docs/adr/).
- `src/lib/` guarda as regras puras (com testes ao lado) **e** os adaptadores do navegador: `store/` (com os hooks `useColecao` e `usePerfil`), `pdf.ts` (pdf.js), `anexos.ts` (IndexedDB e Storage), `pixel.ts` (canvas e áudio) e `sprites.ts` (arte). Os testes cobrem as regras puras. Componentes e hooks de tela ficam em `src/components/`.
- Toda leitura e gravação de dados passa por `src/lib/store` (Supabase quando logado, `localStorage` no modo local; um adaptador para cada, em `store/local.ts` e `store/supabase.ts`).
- Cores sempre pelos tokens CSS de `src/app/globals.css` (`bg-papel`, `text-tinta`, `bg-destaque`…), com contraste mínimo de 4,5:1 nos temas claro e escuro. A única exceção são os gradientes de marca da página inicial (`ChamadaFinal.tsx` e os ícones de `src/app/page.tsx`), que usam hex direto de propósito: são as cores da marca e não mudam com o tema.
- Hover nunca desloca o próprio elemento (o `translate` no alvo entra em loop com o mouse na borda): use sombra, `scale` ou `group-hover` num filho.
- O menu completo do cabeçalho aparece só a partir de `xl` (1280 px); ao adicionar links, confira a largura em ~1060 px e ~1300 px.

## Estrutura

O que não dá para ver só listando as pastas:

- Páginas e rotas de API em `src/app/` (App Router). A rota `/api/gerar` só protege, valida e responde; os prompts, os provedores de IA e a leitura da resposta ficam em `src/lib/ia/`.
- Regras puras em `src/lib/`; a leitura do material (frases, definições, listas) fica em `src/lib/material/`, e os geradores locais (`questoes/`, `mapa.ts`, `resumo.ts`, `cartoes.ts`) dependem dela.
- Hooks com estado ao lado dos componentes, em `src/components/**/use*.ts`.
- Dados só via `src/lib/store`; o banco é `supabase/schema.sql`. O vocabulário está no [`GLOSSARY.md`](GLOSSARY.md) e as decisões em [`docs/adr/`](docs/adr/).
