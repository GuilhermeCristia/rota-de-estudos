-- Execute no Supabase: SQL Editor > New query > cole e rode.
create table if not exists public.registros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null,
  dados jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

create index if not exists registros_user_tipo_idx on public.registros (user_id, tipo, criado_em);

alter table public.registros enable row level security;

create policy "ler os proprios registros" on public.registros
  for select using (auth.uid() = user_id);
create policy "inserir os proprios registros" on public.registros
  for insert with check (auth.uid() = user_id);
create policy "atualizar os proprios registros" on public.registros
  for update using (auth.uid() = user_id);
create policy "apagar os proprios registros" on public.registros
  for delete using (auth.uid() = user_id);
