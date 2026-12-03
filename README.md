# Say

SaaS para criar vídeos de YouTube: o cliente entra com Google, escolhe tema, formato e estilo, e o Say gera roteiro, narração e edição na nuvem, com as chaves de IA do próprio cliente.

Já tem: login Google, moldes por canal, escolha de estilo/tema, geração do vídeo ponta a ponta e envio ou agendamento no YouTube pelo canal do cliente. Também recebe as vendas da Kiwify e mostra um painel por produto e por canal. O radar de ideias vem na próxima etapa.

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
| `worker/` | Processo que consome as filas de geração e de envio ao YouTube |
| `lib/moldes.ts` | Molde vira perfil para o roteiro e chamada do produto na descrição |
| `lib/kiwify.ts` | Confere a assinatura do webhook da Kiwify e normaliza a venda |
| `lib/youtube.ts` | Autorização do canal, envio retomável e thumbnail |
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
3. YouTube (mesmo projeto do Google Cloud):
   - Ative a **YouTube Data API v3** em APIs e serviços > Biblioteca.
   - No mesmo cliente OAuth, adicione o URI de redirecionamento `http://localhost:3000/youtube/callback` (e o de produção).
   - Na tela de permissão OAuth, adicione os escopos `youtube.upload` e `youtube.readonly` e, enquanto o app não for verificado, cadastre os e-mails de teste (até 100).
   - Rode também `supabase/migrations/0002_youtube.sql`, `0003_moldes.sql` e `0004_vendas.sql`, nessa ordem.
4. Copie `.env.example` para `.env.local` e preencha. Gere a chave de criptografia com `openssl rand -base64 32`.
5. Em dois terminais:

```bash
npm run dev       # site em http://localhost:3000
npm run worker    # gerador de vídeos (SAY_DEV_MOCK=1 npm run worker para testar sem chaves)
```

6. Entre com Google, cadastre as chaves e conecte o canal em Configurações, gere o primeiro vídeo e publique pela página dele.

## Vendas da Kiwify

Em Vendas, o Say mostra o endereço de webhook próprio do cliente. Na Kiwify (Apps > Webhooks), o cliente cria um webhook com esse endereço, marca Compra aprovada, Compra reembolsada e Chargeback, e cola o token no Say. Cada aviso é conferido pela assinatura HMAC-SHA1 do corpo com esse token. O endpoint usa a `SUPABASE_SERVICE_ROLE_KEY`, então ela precisa estar também no ambiente do site (só no servidor). Os dados do comprador não são guardados.

## Deploy sugerido

- Site: Vercel (`npm run build`).
- Worker: qualquer servidor com Docker (Railway, Fly.io) usando `Dockerfile.worker`. Para mais vazão, suba mais réplicas: a fila no banco evita que dois workers peguem o mesmo vídeo.

## Pontos de atenção

- **Voz da OpenAI:** o modelo `gpt-4o-mini-tts` tem desligamento anunciado para 06/01/2027. Por isso o padrão é ElevenLabs; o modelo da OpenAI pode ser trocado em `OPENAI_TTS_MODEL`.
- **Cota do YouTube:** pela documentação atual do Google, o projeto inteiro tem **100 envios por dia** (somando todos os clientes) e a thumbnail gasta 50 das 10 mil unidades diárias. Para vender em escala, é preciso pedir aumento de cota pela auditoria da API.
- **App não verificado:** até a verificação do Google, só os e-mails de teste cadastrados (até 100) conseguem conectar o canal, e o Google mostra o aviso de "app não verificado".
- **Thumbnail personalizada** só funciona em canais verificados por telefone; se falhar, o vídeo sobe mesmo assim e o Say avisa.
- **Envio do arquivo** lê o vídeo inteiro na memória, o que serve para os vídeos do protótipo. Vídeos longos de verdade pedem envio em partes.
- **Valores da Kiwify:** a documentação só garante `order_id`, `order_status` e `webhook_event_type` no corpo do aviso. Os valores são lidos dos campos conhecidos e tratados como centavos; confira com o botão Testar webhook da Kiwify antes de confiar nos totais.
- **Arquivos antigos:** apagar do Storage os vídeos já postados ainda não está feito (previsto no plano para segurar o custo do pagamento único).
