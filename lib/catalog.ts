// Listas que a interface e o worker compartilham (sem dependências de servidor).

export const TEXT_MODELS = [
  { id: "claude-opus-5-5", nome: "Claude Opus 5.5 (melhor qualidade)" },
  { id: "claude-sonnet-5-5", nome: "Claude Sonnet 5.5 (equilíbrio)" },
  { id: "claude-haiku-5-5", nome: "Claude Haiku 5.5 (mais barato)" },
] as const;

export const DEFAULT_TEXT_MODEL = "claude-opus-5-5";

export type VoiceProvider = "elevenlabs" | "openai";

export const VOICE_PROVIDERS: { id: VoiceProvider; nome: string; vozes: { id: string; nome: string }[] }[] = [
  {
    id: "elevenlabs",
    nome: "ElevenLabs (recomendado para português)",
    // IDs de vozes da biblioteca pública; o cliente pode colar outro ID nas configurações.
    vozes: [{ id: "JBFqnCBsd6RMkjVDRZzb", nome: "George (masculina, narrador)" }],
  },
  {
    id: "openai",
    nome: "OpenAI (mais barato)",
    vozes: [
      { id: "marin", nome: "Marin" },
      { id: "cedar", nome: "Cedar" },
      { id: "onyx", nome: "Onyx (grave)" },
      { id: "nova", nome: "Nova" },
    ],
  },
];

