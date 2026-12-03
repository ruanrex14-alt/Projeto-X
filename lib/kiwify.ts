import { createHmac, timingSafeEqual } from "node:crypto";

// Webhook de vendas da Kiwify (docs.kiwify.com.br, "Receber e validar webhooks"):
// POST com JSON e ?signature=<HMAC-SHA1 hex do corpo cru, com o token do webhook como chave>.

export function assinaturaValida(corpoCru: string, token: string, assinatura: string | null): boolean {
  if (!assinatura || !/^[0-9a-f]{40}$/i.test(assinatura)) return false;
  const esperado = createHmac("sha1", token).update(corpoCru, "utf8").digest();
  return timingSafeEqual(esperado, Buffer.from(assinatura, "hex"));
}

const EVENTOS: Record<string, "aprovada" | "reembolsada" | "chargeback"> = {
  order_approved: "aprovada",
  order_refunded: "reembolsada",
  chargeback: "chargeback",
};

export type VendaNormalizada = {
  order_id: string;
  evento: "aprovada" | "reembolsada" | "chargeback";
  produto_id: string | null;
  produto_nome: string | null;
  valor_centavos: number;
  liquido_centavos: number;
  moeda: string;
  metodo_pagamento: string | null;
  ocorrido_em: string;
};

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const str = (...vs: unknown[]) => {
  for (const v of vs) if ((typeof v === "string" && v) || typeof v === "number") return String(v);
  return null;
};
const centavos = (...vs: unknown[]) => {
  for (const v of vs) {
    const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
    if (Number.isFinite(n)) return Math.round(n);
  }
  return 0;
};
const data = (...vs: unknown[]) => {
  for (const v of vs) {
    if (typeof v !== "string") continue;
    const d = new Date(v.includes("T") || v.endsWith("Z") ? v : v.replace(" ", "T") + "-03:00");
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
};

/**
 * Converte o corpo do webhook no que o painel precisa. Devolve null para eventos que não entram
 * no painel (pix/boleto gerado, recusada, carrinho abandonado, assinaturas).
 * A documentação só garante order_id, order_status e webhook_event_type no corpo; os demais campos
 * são lidos dos dois formatos conhecidos (Product/Commissions e product/payment), com valores em centavos.
 */
export function normalizarVenda(body: unknown): VendaNormalizada | null {
  const b = obj(body);
  const evento = EVENTOS[String(b.webhook_event_type ?? "")];
  const order_id = str(b.order_id, b.id);
  if (!evento || !order_id) return null;
  const produto = { ...obj(b.product), ...obj(b.Product) };
  const pagamento = { ...obj(b.payment), ...obj(b.Commissions) };
  return {
    order_id,
    evento,
    produto_id: str(produto.product_id, produto.id),
    produto_nome: str(produto.product_name, produto.name)?.slice(0, 200) ?? null,
    valor_centavos: centavos(pagamento.charge_amount, pagamento.product_base_price),
    liquido_centavos: centavos(pagamento.my_commission, b.net_amount, pagamento.net_amount, pagamento.charge_amount),
    moeda: (str(pagamento.charge_currency, pagamento.currency, b.currency) ?? "BRL").slice(0, 3).toUpperCase(),
    metodo_pagamento: str(b.payment_method)?.slice(0, 30) ?? null,
    ocorrido_em:
      evento === "aprovada"
        ? data(b.approved_date, b.created_at)
        : data(b.refunded_at, b.updated_at, b.created_at),
  };
}

export function formatarReais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
