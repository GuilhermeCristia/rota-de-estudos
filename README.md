# Rota de Estudos

Site de plano de estudos para **universitários e concurseiros**:

- **Plano de estudos**: perfil (faculdade ou concurso), matérias com peso/prioridade, dias disponíveis e meta semanal; o cronograma da semana é montado automaticamente (matérias com prova nos próximos 14 dias ganham prioridade).
- **Mapa mental a partir de PDF**: o PDF é lido no navegador (pdf.js) e vira um mapa mental interativo, com visualização em lista para leitores de tela e exportação em SVG.
- **Questionários**: gerados do mesmo PDF (ou criados manualmente), com correção, explicação e revisão dos erros.
- **Índice de evolução** (0–100): constância (35%) + meta semanal de horas (30%) + acertos nos questionários (35%), com gráficos por semana e por matéria.
- **Acessibilidade**: fonte Atkinson Hyperlegible, ajuste de tamanho do texto, tema escuro, alto contraste, navegação por teclado, link "pular para o conteúdo", `aria-live` nas respostas e tabelas alternativas aos gráficos.

## Stack

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (login e banco) · API da Anthropic (opcional).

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
```

Configuração em `eslint.config.mjs` (flat config), `.prettierrc` e `.editorconfig`. O `.gitattributes` fixa finais de linha LF.

## Supabase (login + dados na nuvem)

1. Crie um projeto em https://supabase.com.
2. Em **SQL Editor**, rode o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) (cria a tabela `registros` com RLS).
3. Em **Project Settings → API**, copie a URL e a chave `anon` para `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Em **Authentication → URL Configuration**, coloque a URL do site da Vercel em _Site URL_.

## IA opcional

Defina `ANTHROPIC_API_KEY` (e, se quiser, `ANTHROPIC_MODEL`). Com a chave, a página Gerar mostra a opção **Usar IA**, que gera mapas mais elaborados e questões no estilo de banca (concurseiro) ou de prova universitária. Se a IA falhar, o site cai automaticamente na geração local.

## Deploy na Vercel

1. Importe o repositório em https://vercel.com/new.
2. Adicione as variáveis de ambiente acima em **Settings → Environment Variables**.
3. Deploy. A cada `git push` na `main` a Vercel publica de novo.

## Estrutura

```
src/app/            páginas (painel, plano, estudar, gerar, materiais, questionarios, entrar) e API (/api/gerar, /api/status)
src/components/     cabeçalho, provedores (auth/acessibilidade), mapa mental, gráficos
src/lib/            dados (store), geração local, leitura de PDF, cronograma, índice de evolução
supabase/schema.sql tabela e políticas de segurança
```
