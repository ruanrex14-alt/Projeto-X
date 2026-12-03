// Worker do Say: pega pedidos da fila no banco, gera o vídeo e salva no Storage.
// Rode com `npm run worker`. Precisa de SUPABASE_SERVICE_ROLE_KEY e SAY_ENCRYPTION_KEY.
// Para testar sem chaves de IA: SAY_DEV_MOCK=1 (roteiro falso e voz local em inglês).
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { decryptSecret } from "../lib/crypto";
import { descricaoComProduto } from "../lib/moldes";
import { generateVideo } from "../lib/pipeline";
import { DEFAULT_TEXT_MODEL } from "../lib/pipeline/script";
import type { VoiceProvider } from "../lib/pipeline/tts";
import type { Formato } from "../lib/styles";
import { refreshAccessToken, setThumbnail, uploadVideo, type UploadMeta } from "../lib/youtube";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error("Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env");
  process.exit(1);
}
const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const MOCK = process.env.SAY_DEV_MOCK === "1";
const POLL_MS = Number(process.env.SAY_WORKER_POLL_MS ?? 3000);

type VideoRow = {
  id: string;
  user_id: string;
  tema: string;
  estilo: string;
  formato: Formato;
  molde: string | null;
  molde_id: string | null;
};

async function loadKeys(userId: string) {
  const [{ data: keys, error: e1 }, { data: settings, error: e2 }] = await Promise.all([
    db.from("api_keys").select("provider, secret").eq("user_id", userId),
    db.from("user_settings").select("*").eq("user_id", userId).maybeSingle(),
  ]);
  if (e1) throw e1;
  if (e2) throw e2;
  const plain = new Map<string, string>((keys ?? []).map((k) => [k.provider, decryptSecret(k.secret)]));
  const provider: VoiceProvider = settings?.voice_provider ?? "elevenlabs";
  const voiceKey = plain.get(provider);
  return {
    textModel: (settings?.text_model as string) ?? DEFAULT_TEXT_MODEL,
    anthropicKey: plain.get("anthropic"),
    voz: voiceKey ? { provider, voice: (settings?.voice_id as string) ?? "JBFqnCBsd6RMkjVDRZzb", apiKey: voiceKey } : undefined,
  };
}

async function processVideo(v: VideoRow) {
  console.log(`[${v.id}] gerando: ${v.tema} (${v.estilo}/${v.formato})`);
  let lastUpdate = 0;
  const progress = async (etapa: string, pct: number) => {
    // Evita martelar o banco: no máximo uma atualização por segundo.
    if (Date.now() - lastUpdate < 1000 && pct < 100) return;
    lastUpdate = Date.now();
    await db.from("videos").update({ etapa, progresso: pct }).eq("id", v.id);
  };

  const keys = await loadKeys(v.user_id);
  const { data: molde } = v.molde_id
    ? await db.from("moldes").select("idioma, produto_nome, produto_link, produto_chamada").eq("id", v.molde_id).maybeSingle()
    : { data: null };
  const result = await generateVideo(
    { tema: v.tema, estilo: v.estilo, formato: v.formato, molde: v.molde ?? undefined, idioma: molde?.idioma, mock: MOCK, ...keys },
    progress,
  );
  try {
    const base = `${v.user_id}/${v.id}`;
    const up = async (file: string, name: string, contentType: string) => {
      const { error } = await db.storage.from("videos").upload(`${base}/${name}`, await readFile(file), { contentType, upsert: true });
      if (error) throw error;
      return `${base}/${name}`;
    };
    const video_path = await up(result.videoFile, "video.mp4", "video/mp4");
    const thumb_path = await up(result.thumbFile, "thumb.jpg", "image/jpeg");
    const { error } = await db
      .from("videos")
      .update({
        status: "pronto", etapa: "pronto", progresso: 100,
        titulo: result.roteiro.titulo, descricao: descricaoComProduto(result.roteiro.descricao, molde), tags: result.roteiro.tags,
        roteiro: result.roteiro, video_path, thumb_path, duracao: Math.round(result.duracao),
        finished_at: new Date().toISOString(),
      })
      .eq("id", v.id);
    if (error) throw error;
    console.log(`[${v.id}] pronto (${result.duracao.toFixed(0)}s)`);
  } finally {
    await result.cleanup();
  }
}

type PublicacaoRow = {
  id: string;
  video_id: string;
  canal_id: string;
  titulo: string;
  descricao: string;
  tags: string[];
  privacidade: UploadMeta["privacidade"];
  publicar_em: string | null;
  conteudo_sintetico: boolean;
};

async function processUpload(p: PublicacaoRow) {
  console.log(`[envio ${p.id}] enviando vídeo ${p.video_id} ao YouTube`);
  const [{ data: video, error: e1 }, { data: canal, error: e2 }] = await Promise.all([
    db.from("videos").select("video_path, thumb_path").eq("id", p.video_id).single(),
    db.from("youtube_channels").select("refresh_token").eq("id", p.canal_id).single(),
  ]);
  if (e1 || !video?.video_path) throw new Error("Vídeo não encontrado no armazenamento");
  if (e2 || !canal) throw new Error("Canal desconectado. Conecte de novo em Configurações.");

  const dir = await mkdtemp(path.join(os.tmpdir(), "say-up-"));
  try {
    const { data: blob, error: e3 } = await db.storage.from("videos").download(video.video_path);
    if (e3 || !blob) throw new Error("Não consegui baixar o vídeo do armazenamento");
    const file = path.join(dir, "video.mp4");
    await writeFile(file, Buffer.from(await blob.arrayBuffer()));

    let accessToken: string;
    try {
      accessToken = await refreshAccessToken(decryptSecret(canal.refresh_token));
    } catch {
      throw new Error("A autorização do canal expirou ou foi revogada. Conecte o canal de novo em Configurações.");
    }
    const youtubeId = await uploadVideo(accessToken, file, {
      titulo: p.titulo, descricao: p.descricao, tags: p.tags, privacidade: p.privacidade,
      publicarEm: p.publicar_em, conteudoSintetico: p.conteudo_sintetico,
    });

    let aviso: string | null = null;
    if (video.thumb_path) {
      try {
        const { data: thumb } = await db.storage.from("videos").download(video.thumb_path);
        if (thumb) await setThumbnail(accessToken, youtubeId, Buffer.from(await thumb.arrayBuffer()));
      } catch (e) {
        // Comum em canal sem verificação por telefone: o vídeo sobe, só a thumbnail fica a padrão.
        console.warn(`[envio ${p.id}] thumbnail não aplicada:`, e instanceof Error ? e.message : e);
        aviso = "O vídeo subiu, mas o YouTube não aceitou a thumbnail. Isso acontece em canais sem verificação por telefone; troque pelo Studio.";
      }
    }
    await db.from("publicacoes").update({ status: "enviado", youtube_video_id: youtubeId, aviso, finished_at: new Date().toISOString() }).eq("id", p.id);
    console.log(`[envio ${p.id}] enviado: https://youtu.be/${youtubeId}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

let stopping = false;
process.on("SIGTERM", () => (stopping = true));
process.on("SIGINT", () => (stopping = true));

/** Pega um item da fila e processa. Devolve true se havia trabalho. */
async function tick<T extends { id: string }>(rpc: string, tabela: string, fn: (row: T) => Promise<void>): Promise<boolean> {
  const { data, error } = await db.rpc(rpc);
  if (error) {
    console.error(`Erro ao ler a fila ${tabela}:`, error.message);
    await new Promise((r) => setTimeout(r, POLL_MS * 3));
    return false;
  }
  const row = (data as T[] | null)?.[0];
  if (!row) return false;
  try {
    await fn(row);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[${tabela} ${row.id}] erro:`, msg);
    await db.from(tabela).update({ status: "erro", erro: msg.slice(0, 1000), finished_at: new Date().toISOString() }).eq("id", row.id);
  }
  return true;
}

async function loop() {
  console.log(`Worker do Say rodando${MOCK ? " (modo de teste, sem IA)" : ""}.`);
  while (!stopping) {
    const fezVideo = await tick("claim_next_video", "videos", processVideo);
    const fezEnvio = await tick("claim_next_upload", "publicacoes", processUpload);
    if (!fezVideo && !fezEnvio) await new Promise((r) => setTimeout(r, POLL_MS));
  }
  console.log("Worker parado.");
}

loop();
