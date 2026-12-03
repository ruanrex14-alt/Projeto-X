import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { getFormato, getStyle, type Formato } from "../styles";
import { concatScenes, renderScene, renderThumbnail } from "./render";
import { generateScript, mockScript, type Roteiro } from "./script";
import { audioDuration, mockSynthesize, synthesize, type VoiceConfig } from "./tts";

// Receita fixa do vídeo: roteiro (IA de texto) -> voz por cena -> montagem por cena -> junta -> thumbnail.

export type GenerateInput = {
  tema: string;
  estilo: string;
  formato: Formato;
  molde?: string;
  idioma?: string;
  textModel: string;
  /** Chave Anthropic do cliente. Ignorada em modo mock. */
  anthropicKey?: string;
  voz?: VoiceConfig;
  mock?: boolean;
};

export type GenerateResult = {
  roteiro: Roteiro;
  videoFile: string;
  thumbFile: string;
  duracao: number;
  /** Pasta temporária: apague com cleanup() depois de enviar os arquivos. */
  workDir: string;
  cleanup: () => Promise<void>;
};

export type Progress = (etapa: string, pct: number) => void | Promise<void>;

export async function generateVideo(input: GenerateInput, onProgress: Progress = () => {}): Promise<GenerateResult> {
  const style = getStyle(input.estilo);
  const formato = getFormato(input.formato);
  const workDir = await mkdtemp(path.join(os.tmpdir(), "say-"));
  const cleanup = () => rm(workDir, { recursive: true, force: true });

  try {
    await onProgress("roteiro", 5);
    const scriptInput = { tema: input.tema, estilo: style, formato: formato.id, cenas: formato.cenas, molde: input.molde, idioma: input.idioma };
    let roteiro: Roteiro;
    if (input.mock) roteiro = mockScript(scriptInput);
    else {
      if (!input.anthropicKey) throw new Error("Cadastre sua chave da Anthropic (Claude) nas Configurações.");
      roteiro = await generateScript(scriptInput, input.anthropicKey, input.textModel);
    }
    if (roteiro.cenas.length === 0) throw new Error("O roteiro veio sem cenas.");

    const sceneFiles: string[] = [];
    let duracao = 0;
    for (const [i, cena] of roteiro.cenas.entries()) {
      await onProgress(`cena ${i + 1} de ${roteiro.cenas.length}`, 10 + Math.round((80 * i) / roteiro.cenas.length));
      const audioFile = path.join(workDir, `a${i}.${input.mock ? "wav" : "mp3"}`);
      if (input.mock) await mockSynthesize(cena.narracao, audioFile);
      else {
        if (!input.voz) throw new Error("Cadastre sua chave de voz nas Configurações.");
        await synthesize(cena.narracao, input.voz, audioFile);
      }
      const audioDur = await audioDuration(audioFile);
      const outFile = path.join(workDir, `cena${i}.mp4`);
      await renderScene({
        style, width: formato.largura, height: formato.altura,
        destaque: cena.destaque, narracao: cena.narracao,
        audioFile, audioDur, workDir, index: i, outFile,
      });
      sceneFiles.push(outFile);
      duracao += audioDur + 0.5;
    }

    await onProgress("juntando cenas", 92);
    const videoFile = path.join(workDir, "video.mp4");
    await concatScenes(sceneFiles, workDir, videoFile);
    const thumbFile = path.join(workDir, "thumb.jpg");
    await renderThumbnail(style, roteiro.titulo, workDir, thumbFile);
    await onProgress("pronto", 100);
    return { roteiro, videoFile, thumbFile, duracao, workDir, cleanup };
  } catch (e) {
    await cleanup();
    throw e;
  }
}
