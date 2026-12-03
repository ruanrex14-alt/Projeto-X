import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import type { StyleRecipe } from "../styles";

// Roteiro, título e descrição: o ÚNICO ponto do pipeline com IA de texto.
// Roda com a chave do próprio cliente e o modelo que ele escolheu.

export { TEXT_MODELS, DEFAULT_TEXT_MODEL } from "../catalog";

export const RoteiroSchema = z.object({
  titulo: z.string().describe("Título do vídeo para o YouTube, até 70 caracteres"),
  descricao: z.string().describe("Descrição para o YouTube, 2 a 4 parágrafos curtos"),
  tags: z.array(z.string()).describe("5 a 10 tags"),
  cenas: z
    .array(
      z.object({
        destaque: z.string().describe("Frase curta de tela, até 6 palavras"),
        narracao: z.string().describe("Texto falado na cena, 1 a 3 frases"),
      }),
    )
    .describe("Cenas em ordem"),
});

export type Roteiro = z.infer<typeof RoteiroSchema>;

export type ScriptInput = {
  tema: string;
  estilo: StyleRecipe;
  formato: "longo" | "short";
  cenas: [number, number];
  idioma?: string;
  molde?: string;
};

export function buildPrompt(input: ScriptInput): string {
  const [min, max] = input.cenas;
  return [
    `Escreva o roteiro de um vídeo de YouTube ${input.formato === "short" ? "no formato Short (vertical, até 60 segundos)" : "longo (horizontal)"}.`,
    `Tema: ${input.tema}`,
    `Idioma: ${input.idioma ?? "português do Brasil"}.`,
    `Tom do estilo "${input.estilo.nome}": ${input.estilo.tomRoteiro}`,
    input.molde ? `Perfil do canal (molde): ${input.molde}` : "",
    `Use entre ${min} e ${max} cenas. A primeira cena é um gancho forte; a última chama para se inscrever.`,
    "Não prometa ganhos financeiros nem invente fatos; se não tiver certeza de um dado, não use números.",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function generateScript(input: ScriptInput, apiKey: string, model: string): Promise<Roteiro> {
  const client = new Anthropic({ apiKey });
  const response = await client.messages.parse({
    model,
    max_tokens: 16000,
    output_config: { format: zodOutputFormat(RoteiroSchema) },
    messages: [{ role: "user", content: buildPrompt(input) }],
  });
  if (response.stop_reason === "refusal") {
    throw new Error("O modelo recusou gerar este roteiro. Tente reformular o tema.");
  }
  if (!response.parsed_output) {
    throw new Error("O modelo não devolveu um roteiro válido. Tente de novo.");
  }
  return response.parsed_output;
}

/** Roteiro falso para testar a montagem sem gastar chave (SAY_DEV_MOCK=1). */
export function mockScript(input: ScriptInput): Roteiro {
  const n = input.cenas[0];
  return {
    titulo: `Teste do Say: ${input.tema}`.slice(0, 70),
    descricao: `Vídeo de teste gerado pelo Say sobre ${input.tema}.`,
    tags: ["say", "teste"],
    cenas: Array.from({ length: n }, (_, i) => ({
      destaque: i === 0 ? input.tema : `Parte ${i + 1}`,
      narracao:
        i === n - 1
          ? "This is the last scene. Subscribe for more videos."
          : `This is scene number ${i + 1} of the test video about the chosen topic.`,
    })),
  };
}
