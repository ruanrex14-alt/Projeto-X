-- Say: vendas da Kiwify recebidas por webhook.

-- Cada cliente tem um endereço próprio de webhook (/api/kiwify/<webhook_id>) e o token
-- da Kiwify (chave do HMAC) criptografado pelo servidor.
create table public.kiwify_integracoes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  webhook_id text not null unique default replace(gen_random_uuid()::text, '-', ''),
  token text,
  token_hint text,
  ultimo_evento_em timestamptz,
  created_at timestamptz not null default now()
);

alter table public.kiwify_integracoes enable row level security;
create policy "kiwify: dono" on public.kiwify_integracoes
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Produto da Kiwify ligado ao molde, para somar as vendas por canal.
alter table public.moldes add column kiwify_produto_id text check (char_length(kiwify_produto_id) <= 100);

-- Uma linha por evento (aprovada, reembolsada, chargeback). Guardamos só o necessário para o
-- painel: nada de nome, e-mail ou CPF do comprador (LGPD).
create table public.vendas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id text not null,
  evento text not null check (evento in ('aprovada', 'reembolsada', 'chargeback')),
  produto_id text,
  produto_nome text,
  valor_centavos bigint not null default 0,
  liquido_centavos bigint not null default 0,
  moeda text not null default 'BRL',
  metodo_pagamento text,
  ocorrido_em timestamptz not null default now(),
  created_at timestamptz not null default now(),
  -- A Kiwify pode mandar o mesmo evento mais de uma vez.
  unique (user_id, order_id, evento)
);

create index vendas_user_data on public.vendas (user_id, ocorrido_em desc);

alter table public.vendas enable row level security;
-- O cliente só lê. Quem grava é o endpoint do webhook, com a service role, depois de conferir a assinatura.
create policy "vendas: dono lê" on public.vendas
  for select to authenticated using (user_id = auth.uid());
