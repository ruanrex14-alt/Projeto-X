-- Say: esquema inicial do protótipo.
-- Rode no SQL Editor do Supabase (ou `supabase db push`).

create extension if not exists pgcrypto;

-- Preferências do cliente: modelo de texto e voz.
create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  text_model text not null default 'claude-opus-5-5',
  voice_provider text not null default 'elevenlabs' check (voice_provider in ('elevenlabs', 'openai')),
  voice_id text not null default 'JBFqnCBsd6RMkjVDRZzb',
  updated_at timestamptz not null default now()
);

-- Chaves de API do cliente, criptografadas pelo servidor (AES-256-GCM, SAY_ENCRYPTION_KEY).
-- O banco nunca vê a chave em texto puro.
create table public.api_keys (
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('anthropic', 'elevenlabs', 'openai')),
  secret text not null,
  hint text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  tema text not null check (char_length(tema) between 3 and 500),
  estilo text not null check (estilo in ('lousa', 'neon', 'documentario')),
  formato text not null check (formato in ('short', 'longo')),
  molde text check (char_length(molde) <= 4000),
  status text not null default 'na_fila' check (status in ('na_fila', 'gerando', 'pronto', 'erro')),
  etapa text,
  progresso int not null default 0,
  titulo text,
  descricao text,
  tags text[],
  roteiro jsonb,
  video_path text,
  thumb_path text,
  duracao numeric,
  erro text,
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index videos_user_created on public.videos (user_id, created_at desc);
create index videos_fila on public.videos (created_at) where status = 'na_fila';

-- RLS: cada cliente só enxerga o que é dele.
alter table public.user_settings enable row level security;
alter table public.api_keys enable row level security;
alter table public.videos enable row level security;

create policy "settings: dono" on public.user_settings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "keys: dono" on public.api_keys
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "videos: dono lê" on public.videos
  for select to authenticated using (user_id = auth.uid());
-- O cliente só cria pedidos na fila; quem muda status é o worker (service role).
create policy "videos: dono cria na fila" on public.videos
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'na_fila' and progresso = 0 and video_path is null);
create policy "videos: dono apaga" on public.videos
  for delete to authenticated using (user_id = auth.uid());

-- Limite de uso justo (pagamento único => nosso custo de servidor precisa de teto).
create or replace function public.check_fair_use() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  limite int := coalesce(nullif(current_setting('say.limite_mensal', true), '')::int, 300);
  usados int;
begin
  select count(*) into usados from public.videos
   where user_id = new.user_id and created_at >= date_trunc('month', now());
  if usados >= limite then
    raise exception 'Limite de % vídeos por mês atingido', limite using errcode = 'P0001';
  end if;
  if exists (select 1 from public.videos where user_id = new.user_id and status in ('na_fila', 'gerando')
             group by user_id having count(*) >= 3) then
    raise exception 'Espere os vídeos na fila terminarem (máximo de 3 ao mesmo tempo)' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger videos_fair_use before insert on public.videos
  for each row execute function public.check_fair_use();

-- Fila: o worker pega o próximo pedido com FOR UPDATE SKIP LOCKED (vários workers sem conflito).
-- Pedidos travados em "gerando" por mais de 30 min voltam para a fila (até 3 tentativas).
create or replace function public.claim_next_video() returns setof public.videos
language plpgsql security definer set search_path = public as $$
begin
  update public.videos
     set status = case when attempts >= 3 then 'erro' else 'na_fila' end,
         erro = case when attempts >= 3 then 'A geração travou 3 vezes. Tente de novo.' else erro end
   where status = 'gerando' and started_at < now() - interval '30 minutes';

  return query
  update public.videos v
     set status = 'gerando', started_at = now(), attempts = v.attempts + 1,
         etapa = 'começando', progresso = 1, erro = null
   where v.id = (
     select id from public.videos
      where status = 'na_fila'
      order by created_at
      for update skip locked
      limit 1)
  returning v.*;
end $$;

revoke all on function public.claim_next_video() from public, anon, authenticated;
grant execute on function public.claim_next_video() to service_role;
revoke all on function public.check_fair_use() from public, anon, authenticated;

-- Armazenamento dos vídeos: bucket privado, pasta = id do cliente.
insert into storage.buckets (id, name, public) values ('videos', 'videos', false)
  on conflict (id) do nothing;

create policy "videos bucket: dono lê" on storage.objects
  for select to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
