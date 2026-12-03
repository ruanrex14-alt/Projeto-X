# Say

SaaS para criar vídeos de YouTube: o cliente entra com Google, escolhe tema, formato e estilo, e o Say gera roteiro, narração e edição na nuvem, com as chaves de IA do próprio cliente.

Este é o **primeiro protótipo**: login Google, escolha de estilo/tema e geração do vídeo ponta a ponta. Postagem no YouTube, moldes completos, radar de ideias e painel de vendas vêm nas próximas etapas.

## Como funciona

```
Navegador (Next.js)  ──cria pedido──▶  Supabase (Postgres + Auth + Storage)
                                            ▲            │
                                            │   claim_next_video() (fila com SKIP LOCKED)
                                            │            ▼
                                   sobe MP4 + thumb   Worker (Node + FFmpeg)
                                                      1. roteiro: Claude, chave do cliente
                                                      2. voz por cena: ElevenLabs ou OpenAI, chave do cliente
                                                      3. montagem por cena com a receita fixa do estilo
                                                      4. junta as cenas e gera a thumbnail
```

- **IA só no roteiro, título e descrição** (`lib/pipeline/script.ts`). A montagem não usa agente: cada estilo é uma receita fixa de FFmpeg (`lib/styles.ts`, `lib/pipeline/render.ts`), então o custo de servidor é previsível.
- **Chaves do cliente** ficam criptografadas com AES-256-GCM (`lib/crypto.ts`). Só o worker as lê.
- **Limite de uso justo** no banco: 300 vídeos por mês e no máximo 3 na fila por cliente (`supabase/migrations/0001_inicial.sql`).

| Pasta | O que tem |
|---|---|
| `app/` | Telas: início, entrar, meus vídeos, novo vídeo, vídeo, configurações |
| `lib/pipeline/` | Roteiro, voz, montagem e o orquestrador `generateVideo` |
| `lib/styles.ts` | Os 3 estilos iniciais: Lousa, Neon e Documentário |
| `worker/` | Processo que consome a fila |
| `supabase/migrations/` | Tabelas, regras de acesso (RLS), fila e bucket |

## Testar a geração sem configurar nada

Precisa de Node 22 e FFmpeg instalados.

```bash
npm install
npm run demo                       # 3 Shorts de teste, um por estilo, em tmp-render/
npm run demo -- --formato=longo --estilo=neon "A história do café"
```

Sem chaves, o demo usa um roteiro falso e a voz local do FFmpeg (em inglês). Com chaves reais:

```bash
ANTHROPIC_API_KEY=... ELEVENLABS_API_KEY=... npm run demo -- --real --estilo=documentario "O mistério do farol"
```

## Rodar o app completo

1. Crie um projeto no [Supabase](https://supabase.com) e rode `supabase/migrations/0001_inicial.sql` no SQL Editor.
2. Login Google:
   - No Google Cloud Console, crie um cliente OAuth do tipo "Aplicativo da Web" e coloque como URI de redirecionamento autorizado `https://SEU-PROJETO.supabase.co/auth/v1/callback`.
   - No Supabase, em Authentication > Providers > Google, cole o Client ID e o Secret.
   - Em Authentication > URL Configuration, adicione `http://localhost:3000/auth/callback` (e depois o domínio de produção).
3. Copie `.env.example` para `.env.local` e preencha. Gere a chave de criptografia com `openssl rand -base64 32`.
4. Em dois terminais:

```bash
npm run dev       # site em http://localhost:3000
npm run worker    # gerador de vídeos (SAY_DEV_MOCK=1 npm run worker para testar sem chaves)
```

5. Entre com Google, cadastre as chaves em Configurações e gere o primeiro vídeo.

## Deploy sugerido

- Site: Vercel (`npm run build`).
- Worker: qualquer servidor com Docker (Railway, Fly.io) usando `Dockerfile.worker`. Para mais vazão, suba mais réplicas: a fila no banco evita que dois workers peguem o mesmo vídeo.

## Pontos de atenção

- **Voz da OpenAI:** o modelo `gpt-4o-mini-tts` tem desligamento anunciado para 06/01/2027. Por isso o padrão é ElevenLabs; o modelo da OpenAI pode ser trocado em `OPENAI_TTS_MODEL`.
- **Postagem no YouTube** ainda não está aqui. Ela depende da verificação do app pelo Google e da auditoria e cota da YouTube Data API. Até lá, o cliente baixa o vídeo e envia pelo YouTube Studio.
- **Arquivos antigos:** apagar do Storage os vídeos já postados ainda não está feito (previsto no plano para segurar o custo do pagamento único).
