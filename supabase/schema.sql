-- Execute no Supabase: SQL Editor > New query > cole e rode. Pode ser rodado de novo sem erro.
create table if not exists public.registros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null,
  dados jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now()
);

create index if not exists registros_user_tipo_idx on public.registros (user_id, tipo, criado_em);

alter table public.registros enable row level security;

drop policy if exists "ler os proprios registros" on public.registros;
create policy "ler os proprios registros" on public.registros
  for select using (auth.uid() = user_id);
drop policy if exists "inserir os proprios registros" on public.registros;
create policy "inserir os proprios registros" on public.registros
  for insert with check (auth.uid() = user_id);
drop policy if exists "atualizar os proprios registros" on public.registros;
create policy "atualizar os proprios registros" on public.registros
  for update using (auth.uid() = user_id);
drop policy if exists "apagar os proprios registros" on public.registros;
create policy "apagar os proprios registros" on public.registros
  for delete using (auth.uid() = user_id);

-- ---------- Storage: PDFs de apoio das disciplinas ----------
-- Bucket privado; cada usuário só acessa a própria pasta (<id do usuário>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materiais', 'materiais', false, 26214400, array['application/pdf'])
on conflict (id) do nothing;

drop policy if exists "ler os proprios arquivos" on storage.objects;
create policy "ler os proprios arquivos" on storage.objects
  for select to authenticated using (bucket_id = 'materiais' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "enviar os proprios arquivos" on storage.objects;
create policy "enviar os proprios arquivos" on storage.objects
  for insert to authenticated with check (bucket_id = 'materiais' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "apagar os proprios arquivos" on storage.objects;
create policy "apagar os proprios arquivos" on storage.objects
  for delete to authenticated using (bucket_id = 'materiais' and (storage.foldername(name))[1] = auth.uid()::text);
