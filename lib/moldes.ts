// Molde = perfil fixo do canal. Vira texto para o roteiro e uma chamada do produto na descrição.

export type Molde = {
  id: string;
  nome: string;
  nicho: string;
  publico: string;
  tom: string;
  idioma: string;
  estilo_padrao: string;
  formato_padrao: string;
  canal_id: string | null;
  produto_nome: string | null;
  produto_link: string | null;
  produto_chamada: string | null;
  observacoes: string;
  kiwify_produto_id?: string | null;
};

/** Texto do perfil passado ao modelo de roteiro. O link do produto não entra: ele vai fixo na descrição. */
export function moldeParaPrompt(m: Molde): string {
  return [
    m.nicho && `Nicho: ${m.nicho}`,
    m.publico && `Público: ${m.publico}`,
    m.tom && `Tom de voz: ${m.tom}`,
    m.produto_nome && `O canal vende: ${m.produto_nome} (pode citar de forma natural no final, sem exagero)`,
    m.observacoes && `Observações: ${m.observacoes}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Bloco que vai no fim da descrição do YouTube, montado sem IA para o link nunca sair errado. */
export function chamadaProduto(m: Pick<Molde, "produto_nome" | "produto_link" | "produto_chamada">): string | null {
  if (!m.produto_link) return null;
  const chamada = m.produto_chamada?.trim() || (m.produto_nome ? `Conheça ${m.produto_nome}:` : "Saiba mais:");
  return `${chamada}\n${m.produto_link}`;
}

export function descricaoComProduto(descricao: string, m: Pick<Molde, "produto_nome" | "produto_link" | "produto_chamada"> | null): string {
  const bloco = m ? chamadaProduto(m) : null;
  return bloco ? `${descricao.trim()}\n\n${bloco}`.slice(0, 5000) : descricao;
}
