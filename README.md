# Rota de Estudos

[![CI](https://github.com/GuilhermeCristia/plano-de-estudos/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/GuilhermeCristia/plano-de-estudos/actions/workflows/ci.yml)

Site de plano de estudos para **universitários e concurseiros**:

- **Plano de estudos**: perfil (faculdade ou concurso), matérias com peso/prioridade, dias disponíveis e meta semanal; o cronograma da semana é montado automaticamente (matérias com prova nos próximos 14 dias ganham prioridade).
- **Mapa mental a partir de PDF**: o PDF é lido no navegador (pdf.js) e vira um mapa mental interativo, com visualização em lista para leitores de tela e exportação em SVG.
- **Questionários**: gerados do mesmo PDF (ou criados manualmente), com correção, explicação e revisão dos erros.
- **Índice de evolução** (0–100): constância (35%) + meta semanal de horas (30%) + acertos nos questionários (35%), com gráficos por semana e por matéria.
- **Acessibilidade**: fonte Atkinson Hyperlegible, ajuste de tamanho do texto, tema escuro, alto contraste, navegação por teclado, link "pular para o conteúdo", `aria-live` nas respostas e tabelas alternativas aos gráficos.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (login e banco, opcional) · IA opcional (Gemini ou Anthropic).

## Rodando localmente

```bash
npm install
cp .env.example .env.local   # preencha se quiser login e IA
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

Os testes cobrem a lógica pura de `src/lib` (geradores locais de questões, mapas e resumos, cronograma, índice de evolução, jogos e regras da Masmorra). Ficam ao lado do código (`src/lib/*.test.ts`) e rodam em ambiente Node, sem navegador nem rede. Os textos de exemplo usados como material estão em `src/test/fixtures.ts` e os construtores de dados (perfil, matéria, registro, datas) em `src/test/dados.ts`. Configuração em `vitest.config.mts` (alias `@/` igual ao do `tsconfig.json`).

Funções que dependem da data recebem `hoje` por parâmetro e a Masmorra recebe o `rng`: nos testes, passe uma data fixa e um gerador previsível (ex.: `() => 0.9`) em vez de mexer no relógio. Para rodar um arquivo só: `npx vitest run src/lib/questoes.test.ts`. Testes marcados com `it.fails` documentam bugs conhecidos que ainda não foram corrigidos: quando o bug for corrigido, o teste passa a "falhar" e basta trocar `it.fails` por `it`.

## Supabase (login + dados na nuvem)

1. Crie um projeto em https://supabase.com.
2. Em **SQL Editor**, rode o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) (cria a tabela `registros` com RLS).
3. Em **Project Settings → API**, copie a URL e a chave `anon` para `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Em **Authentication → URL Configuration**, coloque a URL do site da Vercel em _Site URL_.

## IA opcional

Defina `GEMINI_API_KEY` (plano gratuito do Google AI Studio; `GEMINI_MODEL` aceita uma lista de modelos em ordem de preferência) ou `ANTHROPIC_API_KEY` (e, se quiser, `ANTHROPIC_MODEL`). O Gemini tem prioridade quando as duas estão definidas. Com a chave, a página Gerar mostra a opção **Usar IA**, que gera mapas mais elaborados e questões no estilo de banca (concurseiro) ou de prova universitária. Se a IA falhar, o site cai automaticamente na geração local.

A IA exige login no Supabase: a rota `/api/gerar` só aceita pedidos com o token da sessão (`Authorization: Bearer …`) e responde 401 sem ele; no modo local, a página Gerar usa a geração automática. Os limites de uso ficam na tabela `uso_ia` (função `registrar_uso_ia`, no fim de [`supabase/schema.sql`](supabase/schema.sql)): por padrão 30 chamadas por usuário e 300 no total a cada hora, ajustáveis com `IA_LIMITE_POR_HORA` e `IA_LIMITE_GLOBAL_POR_HORA`. Há também um limite em memória por IP (`IA_LIMITE_POR_IP`, padrão 40 a cada 10 minutos) e o texto enviado é limitado a 150 mil caracteres.

## Deploy na Vercel

1. Importe o repositório em https://vercel.com/new.
2. Adicione as variáveis de ambiente acima em **Settings → Environment Variables**.
3. Deploy. A cada `git push` na `main` a Vercel publica de novo.

## Contribuindo

- Rode `npm run format` e `npm run lint` antes de commitar; o CI (`.github/workflows/ci.yml`) roda lint, formatação, tipos, testes e build em cada PR, sem segredos (o app compila no modo local). Node 24 (`.nvmrc`).
- Textos da interface e nomes no código em português.
- Regras puras ficam em `src/lib/` com testes ao lado; componentes e hooks em `src/components/`. Toda leitura e gravação de dados passa por `src/lib/store.ts` (Supabase quando logado, `localStorage` no modo local).
- Cores sempre pelos tokens CSS de `src/app/globals.css` (`bg-papel`, `text-tinta`, `bg-destaque`…), com contraste mínimo de 4,5:1 nos temas claro e escuro.
- Hover nunca desloca o próprio elemento (o `translate` no alvo entra em loop com o mouse na borda): use sombra, `scale` ou `group-hover` num filho.
- O menu completo do cabeçalho aparece só a partir de `xl` (1280 px); ao adicionar links, confira a largura em ~1060 px e ~1300 px.

## Estrutura

```
src/app/            páginas (painel, plano, estudar, gerar, materiais, questionarios, entrar) e API (/api/gerar, /api/status)
src/components/     cabeçalho, provedores (auth/acessibilidade), mapa mental, gráficos
src/lib/            dados (store), geração local, leitura de PDF, cronograma, índice de evolução
supabase/schema.sql tabela e políticas de segurança
```

## Licença

Distribuído sob a licença MIT. Veja [`LICENSE`](LICENSE).
