-- Say: moldes (perfil fixo de cada canal, reaproveitado em todo vídeo).

create table public.moldes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 80),
  nicho text not null default '' check (char_length(nicho) <= 300),
  publico text not null default '' check (char_length(publico) <= 300),
  tom text not null default '' check (char_length(tom) <= 300),
  idioma text not null default 'português do Brasil' check (char_length(idioma) <= 60),
  estilo_padrao text not null default 'lousa' check (estilo_padrao in ('lousa', 'neon', 'documentario')),
  formato_padrao text not null default 'short' check (formato_padrao in ('short', 'longo')),
  canal_id uuid references public.youtube_channels (id) on delete set null,
  produto_nome text check (char_length(produto_nome) <= 120),
  produto_link text check (produto_link is null or produto_link ~ '^https://'),
  produto_chamada text check (char_length(produto_chamada) <= 300),
  observacoes text not null default '' check (char_length(observacoes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index moldes_user on public.moldes (user_id, nome);

alter table public.moldes enable row level security;
create policy "moldes: dono" on public.moldes
  for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (canal_id is null or exists (select 1 from public.youtube_channels c where c.id = canal_id and c.user_id = auth.uid()))
  );

alter table public.videos add column molde_id uuid references public.moldes (id) on delete set null;

-- O pedido de vídeo só pode apontar para um molde do próprio cliente.
drop policy "videos: dono cria na fila" on public.videos;
create policy "videos: dono cria na fila" on public.videos
  for insert to authenticated
  with check (
    user_id = auth.uid() and status = 'na_fila' and progresso = 0 and video_path is null
    and (molde_id is null or exists (select 1 from public.moldes m where m.id = molde_id and m.user_id = auth.uid()))
  );
