-- Say: conexão de canais do YouTube e fila de publicação.

-- Canal conectado por OAuth do Google (separado do login). O refresh token fica
-- criptografado pelo servidor (SAY_ENCRYPTION_KEY), como as chaves de IA.
create table public.youtube_channels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  channel_id text not null,
  titulo text not null,
  thumbnail_url text,
  refresh_token text not null,
  created_at timestamptz not null default now(),
  unique (user_id, channel_id)
);

alter table public.youtube_channels enable row level security;
create policy "canais: dono" on public.youtube_channels
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.publicacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  video_id uuid not null references public.videos (id) on delete cascade,
  canal_id uuid not null references public.youtube_channels (id) on delete cascade,
  titulo text not null check (char_length(titulo) between 1 and 100),
  descricao text not null default '' check (char_length(descricao) <= 5000),
  tags text[] not null default '{}',
  privacidade text not null check (privacidade in ('private', 'unlisted', 'public')),
  publicar_em timestamptz,
  conteudo_sintetico boolean not null default false,
  status text not null default 'na_fila' check (status in ('na_fila', 'enviando', 'enviado', 'erro')),
  youtube_video_id text,
  aviso text,
  erro text,
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  -- Agendamento no YouTube exige o vídeo privado até a hora marcada.
  check (publicar_em is null or privacidade = 'private')
);

-- Um vídeo só pode ter uma publicação ativa ou feita (evita postar duas vezes).
create unique index publicacoes_uma_por_video on public.publicacoes (video_id)
  where status in ('na_fila', 'enviando', 'enviado');
create index publicacoes_fila on public.publicacoes (created_at) where status = 'na_fila';

alter table public.publicacoes enable row level security;
create policy "publicacoes: dono lê" on public.publicacoes
  for select to authenticated using (user_id = auth.uid());
create policy "publicacoes: dono cria na fila" on public.publicacoes
  for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'na_fila' and youtube_video_id is null
    and exists (select 1 from public.videos v where v.id = video_id and v.user_id = auth.uid() and v.status = 'pronto')
    and exists (select 1 from public.youtube_channels c where c.id = canal_id and c.user_id = auth.uid())
  );

create or replace function public.claim_next_upload() returns setof public.publicacoes
language plpgsql security definer set search_path = public as $$
begin
  update public.publicacoes
     set status = case when attempts >= 3 then 'erro' else 'na_fila' end,
         erro = case when attempts >= 3 then 'O envio travou 3 vezes. Tente de novo.' else erro end
   where status = 'enviando' and started_at < now() - interval '60 minutes';

  return query
  update public.publicacoes p
     set status = 'enviando', started_at = now(), attempts = p.attempts + 1, erro = null
   where p.id = (
     select id from public.publicacoes
      where status = 'na_fila'
      order by created_at
      for update skip locked
      limit 1)
  returning p.*;
end $$;

revoke all on function public.claim_next_upload() from public, anon, authenticated;
grant execute on function public.claim_next_upload() to service_role;
