// Gera um vídeo de teste localmente, sem banco e sem login.
// Sem chaves: usa roteiro falso e voz local (flite) -> `npm run demo`.
// Com chaves reais: ANTHROPIC_API_KEY=... ELEVENLABS_API_KEY=... npm run demo -- --real "tema"
import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { generateVideo } from "../lib/pipeline";
import { DEFAULT_TEXT_MODEL } from "../lib/pipeline/script";
import { STYLES, type Formato } from "../lib/styles";

async function main() {
  const args = process.argv.slice(2);
  const real = args.includes("--real");
  const formato = (args.find((a) => a.startsWith("--formato="))?.split("=")[1] ?? "short") as Formato;
  const estilos = args.find((a) => a.startsWith("--estilo="))?.split("=")[1]?.split(",") ?? STYLES.map((s) => s.id);
  const tema = args.filter((a) => !a.startsWith("--")).join(" ") || "5 curiosidades sobre o oceano";
  const outDir = path.resolve("tmp-render");
  await mkdir(outDir, { recursive: true });

  for (const estilo of estilos) {
    const t0 = Date.now();
    const r = await generateVideo(
      {
        tema, estilo, formato, mock: !real,
        textModel: process.env.SAY_TEXT_MODEL ?? DEFAULT_TEXT_MODEL,
        anthropicKey: process.env.ANTHROPIC_API_KEY,
        voz: process.env.ELEVENLABS_API_KEY
          ? { provider: "elevenlabs", voice: process.env.ELEVENLABS_VOICE ?? "JBFqnCBsd6RMkjVDRZzb", apiKey: process.env.ELEVENLABS_API_KEY }
          : process.env.OPENAI_API_KEY
            ? { provider: "openai", voice: "marin", apiKey: process.env.OPENAI_API_KEY }
            : undefined,
      },
      (etapa, pct) => console.log(`[${estilo}] ${pct}% ${etapa}`),
    );
    const video = path.join(outDir, `${estilo}-${formato}.mp4`);
    await copyFile(r.videoFile, video);
    await copyFile(r.thumbFile, path.join(outDir, `${estilo}-${formato}.jpg`));
    await r.cleanup();
    console.log(`[${estilo}] ${video} (${r.duracao.toFixed(1)}s de vídeo em ${((Date.now() - t0) / 1000).toFixed(1)}s) título: ${r.roteiro.titulo}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
