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

-- ---------- Limite de uso da IA (/api/gerar) ----------
-- Cada chamada à IA grava uma linha. O usuário só lê as próprias linhas e não pode apagar nem
-- alterar nada (senão zeraria o próprio contador); quem grava é a função abaixo.
create table if not exists public.uso_ia (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  alvo text not null,
  criado_em timestamptz not null default now()
);

create index if not exists uso_ia_user_criado_idx on public.uso_ia (user_id, criado_em);
create index if not exists uso_ia_criado_idx on public.uso_ia (criado_em);

alter table public.uso_ia enable row level security;

drop policy if exists "ler o proprio uso da ia" on public.uso_ia;
create policy "ler o proprio uso da ia" on public.uso_ia
  for select to authenticated using (auth.uid() = user_id);

-- Confere os limites e, se couber, registra o uso numa só transação (as chamadas paralelas
-- do mesmo usuário esperam o lock, então não passam juntas do limite).
-- Janela de 1 hora. Devolve 'ok', 'limite_usuario' ou 'limite_global' (soma de todos os usuários,
-- contra quem cria várias contas).
create or replace function public.registrar_uso_ia(
  p_alvo text,
  p_limite_usuario int,
  p_limite_global int
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_usuario uuid := auth.uid();
  v_desde timestamptz := now() - interval '1 hour';
begin
  if v_usuario is null then
    raise exception 'login necessário' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtext('uso_ia:' || v_usuario::text));
  -- a função pode ser chamada direto pela API do Supabase: o teto de 100/hora impede que alguém
  -- passe um limite enorme para encher a tabela e esgotar o limite global dos outros
  if (select count(*) from uso_ia where user_id = v_usuario and criado_em > v_desde)
     >= least(p_limite_usuario, 100) then
    return 'limite_usuario';
  end if;
  if (select count(*) from uso_ia where criado_em > v_desde) >= p_limite_global then
    return 'limite_global';
  end if;
  insert into uso_ia (user_id, alvo) values (v_usuario, left(p_alvo, 20));
  -- faxina: o histórico só precisa cobrir a janela
  delete from uso_ia where criado_em < now() - interval '7 days';
  return 'ok';
end;
$$;

revoke all on function public.registrar_uso_ia(text, int, int) from public, anon;
grant execute on function public.registrar_uso_ia(text, int, int) to authenticated;
