// Worker do Say: pega pedidos da fila no banco, gera o vídeo e salva no Storage.
// Rode com `npm run worker`. Precisa de SUPABASE_SERVICE_ROLE_KEY e SAY_ENCRYPTION_KEY.
// Para testar sem chaves de IA: SAY_DEV_MOCK=1 (roteiro falso e voz local em inglês).
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { decryptSecret } from "../lib/crypto";
import { generateVideo } from "../lib/pipeline";
import { DEFAULT_TEXT_MODEL } from "../lib/pipeline/script";
import type { VoiceProvider } from "../lib/pipeline/tts";
import type { Formato } from "../lib/styles";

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
  const result = await generateVideo(
    { tema: v.tema, estilo: v.estilo, formato: v.formato, molde: v.molde ?? undefined, mock: MOCK, ...keys },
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
        titulo: result.roteiro.titulo, descricao: result.roteiro.descricao, tags: result.roteiro.tags,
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

let stopping = false;
process.on("SIGTERM", () => (stopping = true));
process.on("SIGINT", () => (stopping = true));

async function loop() {
  console.log(`Worker do Say rodando${MOCK ? " (modo de teste, sem IA)" : ""}.`);
  while (!stopping) {
    const { data, error } = await db.rpc("claim_next_video");
    if (error) {
      console.error("Erro ao ler a fila:", error.message);
      await new Promise((r) => setTimeout(r, POLL_MS * 3));
      continue;
    }
    const v = (data as VideoRow[] | null)?.[0];
    if (!v) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      continue;
    }
    try {
      await processVideo(v);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`[${v.id}] erro:`, msg);
      await db.from("videos").update({ status: "erro", erro: msg.slice(0, 1000), finished_at: new Date().toISOString() }).eq("id", v.id);
    }
  }
  console.log("Worker parado.");
}

loop();
