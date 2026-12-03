import { readFile, stat } from "node:fs/promises";

// Integração com a YouTube Data API v3 pela API oficial (OAuth, sem senha).
// Cota padrão do projeto Google: 100 envios (videos.insert) por dia, somando todos os clientes;
// thumbnails.set gasta 50 unidades do balde geral de 10 mil por dia.

export const YOUTUBE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.upload",
  "https://www.googleapis.com/auth/youtube.readonly",
];

function googleEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Configure GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET");
  return { clientId, clientSecret };
}

export function buildAuthUrl(redirectUri: string, state: string): string {
  const { clientId } = googleEnv();
  const p = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: YOUTUBE_SCOPES.join(" "),
    access_type: "offline",
    // "consent" garante que o Google devolva o refresh token mesmo se o cliente já autorizou antes.
    prompt: "consent select_account",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function tokenRequest(body: Record<string, string>) {
  const { clientId, clientSecret } = googleEnv();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...body }),
  });
  const json = (await res.json()) as { access_token?: string; refresh_token?: string; error?: string; error_description?: string };
  if (!res.ok || !json.access_token) {
    throw new Error(`Google recusou o token: ${json.error_description ?? json.error ?? res.status}`);
  }
  return json as { access_token: string; refresh_token?: string };
}

export function exchangeCode(code: string, redirectUri: string) {
  return tokenRequest({ code, redirect_uri: redirectUri, grant_type: "authorization_code" });
}

export async function refreshAccessToken(refreshToken: string): Promise<string> {
  return (await tokenRequest({ refresh_token: refreshToken, grant_type: "refresh_token" })).access_token;
}

export async function getMyChannels(accessToken: string) {
  const res = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`YouTube respondeu ${res.status} ao ler o canal`);
  const json = (await res.json()) as {
    items?: { id: string; snippet: { title: string; thumbnails?: { default?: { url: string } } } }[];
  };
  return (json.items ?? []).map((c) => ({ id: c.id, titulo: c.snippet.title, thumbnail: c.snippet.thumbnails?.default?.url ?? null }));
}

export type UploadMeta = {
  titulo: string;
  descricao: string;
  tags: string[];
  privacidade: "private" | "unlisted" | "public";
  publicarEm: string | null;
  conteudoSintetico: boolean;
};

/** Envio retomável (resumable): abre a sessão com os metadados e manda o arquivo. */
export async function uploadVideo(accessToken: string, file: string, meta: UploadMeta): Promise<string> {
  const { size } = await stat(file);
  const init = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${accessToken}`,
        "content-type": "application/json; charset=UTF-8",
        "x-upload-content-type": "video/mp4",
        "x-upload-content-length": String(size),
      },
      body: JSON.stringify({
        snippet: {
          title: meta.titulo.slice(0, 100),
          description: meta.descricao.slice(0, 5000),
          tags: meta.tags.slice(0, 30),
          defaultLanguage: "pt-BR",
          defaultAudioLanguage: "pt-BR",
        },
        status: {
          privacyStatus: meta.privacidade,
          ...(meta.publicarEm ? { publishAt: meta.publicarEm } : {}),
          selfDeclaredMadeForKids: false,
          containsSyntheticMedia: meta.conteudoSintetico,
        },
      }),
    },
  );
  if (!init.ok) throw new Error(`YouTube recusou o envio (${init.status}): ${(await init.text()).slice(0, 400)}`);
  const location = init.headers.get("location");
  if (!location) throw new Error("YouTube não devolveu o endereço de envio");

  // Protótipo: lê o arquivo inteiro (vídeos de poucas dezenas de MB). Vídeos longos de verdade pedem envio em partes.
  const res = await fetch(location, {
    method: "PUT",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "video/mp4", "content-length": String(size) },
    body: new Uint8Array(await readFile(file)),
  });
  if (!res.ok) throw new Error(`Falha ao enviar o arquivo (${res.status}): ${(await res.text()).slice(0, 400)}`);
  const json = (await res.json()) as { id?: string };
  if (!json.id) throw new Error("YouTube não devolveu o id do vídeo");
  return json.id;
}

/** Thumbnail personalizada. Só funciona em canais verificados por telefone; falha não impede a postagem. */
export async function setThumbnail(accessToken: string, videoId: string, jpeg: Buffer): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}`, {
    method: "POST",
    headers: { authorization: `Bearer ${accessToken}`, "content-type": "image/jpeg" },
    body: new Uint8Array(jpeg),
  });
  if (!res.ok) throw new Error(`thumbnail (${res.status}): ${(await res.text()).slice(0, 200)}`);
}
