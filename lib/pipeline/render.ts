import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import type { StyleRecipe } from "../styles";

const run = promisify(execFile);

// Montagem com FFmpeg seguindo a receita fixa do estilo.
// Uma cena = fundo do estilo + frase de destaque + narração escrita, com a duração do áudio da cena.

const FONT_DIR = process.env.SAY_FONT_DIR ?? "/usr/share/fonts/truetype/dejavu";
const FPS = 30;

/** Largura média de um caractere em relação ao tamanho da fonte (maiúsculas em negrito; a serifada é mais larga). */
function larguraChar(kind: "sans" | "serif", maiusculas: boolean) {
  if (kind === "serif") return maiusculas ? 0.78 : 0.6;
  return maiusculas ? 0.68 : 0.56;
}

function fontFile(kind: "sans" | "serif") {
  return path.join(FONT_DIR, kind === "serif" ? "DejaVuSerif-Bold.ttf" : "DejaVuSans-Bold.ttf");
}

export function wrapText(text: string, maxChars: number): string {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= maxChars) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines.join("\n");
}

function backgroundInput(style: StyleRecipe, w: number, h: number, dur: number): string {
  const f = style.render.fundo;
  if (f.tipo === "cor") return `color=c=${f.cor}:s=${w}x${h}:r=${FPS}:d=${dur.toFixed(3)}`;
  const cores = f.cores.map((c, i) => `c${i}=${c}`).join(":");
  return `gradients=s=${w}x${h}:${cores}:n=${f.cores.length}:speed=${f.velocidade}:r=${FPS}:d=${dur.toFixed(3)}`;
}

type SceneOpts = {
  style: StyleRecipe;
  width: number;
  height: number;
  destaque: string;
  narracao: string;
  audioFile: string;
  audioDur: number;
  workDir: string;
  index: number;
  outFile: string;
};

export async function renderScene(o: SceneOpts): Promise<void> {
  const { style, width: w, height: h } = o;
  const vertical = h > w;
  const dur = o.audioDur + 0.5;
  const base = Math.min(w, h);
  const destaqueSize = Math.round(base * (vertical ? 0.085 : 0.09));
  const narrSize = Math.round(base * (vertical ? 0.048 : 0.042));
  const destaqueFile = path.join(o.workDir, `d${o.index}.txt`);
  const narrFile = path.join(o.workDir, `n${o.index}.txt`);
  await writeFile(destaqueFile, wrapText(o.destaque.toUpperCase(), Math.floor((w * 0.85) / (destaqueSize * larguraChar(style.render.fonte, true)))));
  await writeFile(narrFile, wrapText(o.narracao, Math.floor((w * 0.86) / (narrSize * larguraChar(style.render.fonte, false)))));

  const r = style.render;
  const font = fontFile(r.fonte);
  const filters: string[] = [];
  if (r.granulado) filters.push("noise=alls=7:allf=t");
  if (r.vinheta) filters.push("vignette=PI/4");
  // Faixa escura atrás da narração (estilo legenda).
  if (r.faixaLegenda) filters.push(`drawbox=x=0:y=ih*0.62:w=iw:h=ih*0.30:color=black@0.45:t=fill`);
  filters.push(
    `drawtext=fontfile=${font}:textfile=${destaqueFile}:fontsize=${destaqueSize}:fontcolor=${r.corDestaque}` +
      `:text_align=C:line_spacing=${Math.round(destaqueSize * 0.2)}:x=(w-text_w)/2:y=h*${vertical ? 0.3 : 0.24}` +
      `:shadowcolor=black@0.6:shadowx=3:shadowy=3`,
  );
  filters.push(
    `drawtext=fontfile=${font}:textfile=${narrFile}:fontsize=${narrSize}:fontcolor=${r.corTexto}` +
      `:text_align=C:line_spacing=${Math.round(narrSize * 0.35)}:x=(w-text_w)/2:y=h*0.66` +
      `:shadowcolor=black@0.7:shadowx=2:shadowy=2`,
  );
  filters.push(`fade=t=in:st=0:d=0.25,fade=t=out:st=${(dur - 0.25).toFixed(3)}:d=0.25`);

  await run(
    "ffmpeg",
    [
      "-y", "-loglevel", "error",
      "-f", "lavfi", "-i", backgroundInput(style, w, h, dur),
      "-i", o.audioFile,
      "-filter_complex", `[0:v]${filters.join(",")}[v];[1:a]apad,atrim=0:${dur.toFixed(3)},aresample=44100,aformat=channel_layouts=stereo[a]`,
      "-map", "[v]", "-map", "[a]",
      "-c:v", "libx264", "-preset", process.env.SAY_X264_PRESET ?? "veryfast", "-crf", "23", "-maxrate", "5M", "-bufsize", "10M", "-pix_fmt", "yuv420p", "-r", String(FPS),
      "-c:a", "aac", "-b:a", "160k",
      "-t", dur.toFixed(3),
      o.outFile,
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );
}

export async function concatScenes(sceneFiles: string[], workDir: string, outFile: string): Promise<void> {
  const list = path.join(workDir, "cenas.txt");
  await writeFile(list, sceneFiles.map((f) => `file '${f}'`).join("\n"));
  await run("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", outFile]);
}

export async function renderThumbnail(style: StyleRecipe, titulo: string, workDir: string, outFile: string): Promise<void> {
  const w = 1280, h = 720;
  const size = 88;
  const txt = path.join(workDir, "thumb.txt");
  await writeFile(txt, wrapText(titulo.toUpperCase(), Math.floor((w * 0.88) / (size * larguraChar(style.render.fonte, true)))));
  const r = style.render;
  const filters = [
    ...(r.vinheta ? ["vignette=PI/4"] : []),
    `drawtext=fontfile=${fontFile(r.fonte)}:textfile=${txt}:fontsize=${size}:fontcolor=${r.corDestaque}:text_align=C` +
      `:line_spacing=14:x=(w-text_w)/2:y=(h-text_h)/2:borderw=5:bordercolor=black`,
  ];
  await run("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "lavfi", "-i", backgroundInput(style, w, h, 1),
    "-vf", filters.join(","), "-frames:v", "1", "-q:v", "3", outFile,
  ]);
}
