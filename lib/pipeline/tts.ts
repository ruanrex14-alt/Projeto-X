import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { promisify } from "node:util";

const run = promisify(execFile);

// Voz da narração: sintética, com a chave do próprio cliente.
// ElevenLabs é o padrão (melhor português). OpenAI fica como opção mais barata,
// mas o modelo de TTS dele tem desligamento anunciado (ver OPENAI_TTS_MODEL).

import type { VoiceProvider } from "../catalog";
export { VOICE_PROVIDERS, type VoiceProvider } from "../catalog";

export type VoiceConfig = { provider: VoiceProvider; voice: string; apiKey: string };

export async function synthesize(text: string, cfg: VoiceConfig, outFile: string): Promise<void> {
  const audio = cfg.provider === "elevenlabs" ? await elevenlabs(text, cfg) : await openai(text, cfg);
  await writeFile(outFile, audio);
}

async function elevenlabs(text: string, cfg: VoiceConfig): Promise<Buffer> {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(cfg.voice)}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": cfg.apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        text,
        model_id: process.env.ELEVENLABS_MODEL ?? "eleven_multilingual_v2",
      }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs respondeu ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return Buffer.from(await res.arrayBuffer());
}

async function openai(text: string, cfg: VoiceConfig): Promise<Buffer> {
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { authorization: `Bearer ${cfg.apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts",
      voice: cfg.voice,
      input: text,
      instructions: "Fale em português do Brasil, com tom de narrador de YouTube, claro e animado.",
      response_format: "mp3",
    }),
  });
  if (!res.ok) throw new Error(`OpenAI TTS respondeu ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Voz local e gratuita (flite, em inglês) só para testar a montagem: SAY_DEV_MOCK=1. */
export async function mockSynthesize(text: string, outFile: string): Promise<void> {
  const safe = text.replace(/[^\p{L}\p{N} .,!?-]/gu, " ").replace(/:/g, " ");
  await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `flite=text='${safe.replace(/'/g, "")}'`, "-ar", "44100", "-ac", "1", outFile]);
}

export async function audioDuration(file: string): Promise<number> {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]);
  const d = parseFloat(stdout.trim());
  if (!Number.isFinite(d)) throw new Error(`Não consegui medir a duração de ${file}`);
  return d;
}
