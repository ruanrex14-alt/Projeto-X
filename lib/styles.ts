// Catálogo de estilos de edição do Say.
// Cada estilo é uma "receita fixa" de montagem: o servidor não usa agente livre,
// só aplica estes parâmetros no FFmpeg. Assim o custo de montagem é previsível.

export type StyleId = "lousa" | "neon" | "documentario";

export type StyleRecipe = {
  id: StyleId;
  nome: string;
  descricao: string;
  /** Nível de consumo de IA do estilo (todos os 3 primeiros só usam texto + voz). */
  consumo: "baixo" | "medio" | "alto";
  /** Prévia para a tela de escolha (CSS). */
  previewCss: string;
  render: {
    fundo:
      | { tipo: "cor"; cor: string }
      | { tipo: "gradiente"; cores: string[]; velocidade: number };
    corDestaque: string;
    corTexto: string;
    fonte: "sans" | "serif";
    vinheta: boolean;
    granulado: boolean;
    /** Faixa escura atrás da narração, estilo legenda. */
    faixaLegenda: boolean;
  };
  /** Instrução de tom passada ao modelo de texto junto com o tema. */
  tomRoteiro: string;
};

export const STYLES: StyleRecipe[] = [
  {
    id: "lousa",
    nome: "Lousa",
    descricao: "Fundo escuro liso e frases grandes. Rápido de gerar, ótimo para listas e explicações.",
    consumo: "baixo",
    previewCss: "background:#111827;color:#facc15",
    render: {
      fundo: { tipo: "cor", cor: "0x111827" },
      corDestaque: "0xfacc15",
      corTexto: "white",
      fonte: "sans",
      vinheta: false,
      granulado: false,
      faixaLegenda: false,
    },
    tomRoteiro: "Didático e direto, frases curtas, cada cena traz uma ideia só.",
  },
  {
    id: "neon",
    nome: "Neon",
    descricao: "Gradiente animado com cores vivas. Bom para curiosidades, tecnologia e Shorts.",
    consumo: "baixo",
    previewCss: "background:linear-gradient(135deg,#7c3aed,#db2777,#0ea5e9);color:#fff",
    render: {
      fundo: { tipo: "gradiente", cores: ["0x7c3aed", "0xdb2777", "0x0ea5e9"], velocidade: 0.015 },
      corDestaque: "white",
      corTexto: "white",
      fonte: "sans",
      vinheta: false,
      granulado: false,
      faixaLegenda: true,
    },
    tomRoteiro: "Energético e curioso, com ganchos fortes e perguntas para prender a atenção.",
  },
  {
    id: "documentario",
    nome: "Documentário",
    descricao: "Clima escuro com vinheta e granulado, letra serifada. Para histórias, mistérios e biografias.",
    consumo: "baixo",
    previewCss: "background:radial-gradient(circle,#3f3a33,#0c0a09);color:#e7e5e4;font-family:serif",
    render: {
      fundo: { tipo: "cor", cor: "0x1c1917" },
      corDestaque: "0xf5d0a9",
      corTexto: "0xe7e5e4",
      fonte: "serif",
      vinheta: true,
      granulado: true,
      faixaLegenda: true,
    },
    tomRoteiro: "Narrativo e envolvente, como um documentário, com suspense entre as cenas.",
  },
];

export function getStyle(id: string): StyleRecipe {
  const s = STYLES.find((x) => x.id === id);
  if (!s) throw new Error(`Estilo desconhecido: ${id}`);
  return s;
}

export type Formato = "longo" | "short";

export const FORMATOS: { id: Formato; nome: string; largura: number; altura: number; cenas: [number, number] }[] = [
  { id: "short", nome: "Short (vertical, até 60s)", largura: 1080, altura: 1920, cenas: [4, 6] },
  { id: "longo", nome: "Vídeo longo (horizontal, ~2 a 3 min no protótipo)", largura: 1920, altura: 1080, cenas: [8, 12] },
];

export function getFormato(id: string) {
  const f = FORMATOS.find((x) => x.id === id);
  if (!f) throw new Error(`Formato desconhecido: ${id}`);
  return f;
}
