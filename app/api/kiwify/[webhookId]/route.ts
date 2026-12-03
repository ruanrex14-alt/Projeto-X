import { NextResponse, type NextRequest } from "next/server";
import { decryptSecret } from "@/lib/crypto";
import { assinaturaValida, normalizarVenda } from "@/lib/kiwify";
import { createAdminClient } from "@/lib/supabase/admin";

// Recebe as vendas da Kiwify. Cada cliente tem o próprio endereço; a assinatura HMAC
// com o token dele prova que a chamada veio da Kiwify.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/kiwify/[webhookId]">) {
  const { webhookId } = await ctx.params;
  if (!/^[0-9a-f]{32}$/.test(webhookId)) return NextResponse.json({ erro: "não encontrado" }, { status: 404 });

  const corpo = await request.text(); // corpo cru: a assinatura é sobre os bytes exatos
  if (corpo.length > 256 * 1024) return NextResponse.json({ erro: "corpo grande demais" }, { status: 413 });

  const db = createAdminClient();
  const { data: integ } = await db.from("kiwify_integracoes").select("user_id, token").eq("webhook_id", webhookId).maybeSingle();
  if (!integ?.token) return NextResponse.json({ erro: "não encontrado" }, { status: 404 });
  if (!assinaturaValida(corpo, decryptSecret(integ.token), request.nextUrl.searchParams.get("signature"))) {
    return NextResponse.json({ erro: "assinatura inválida" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(corpo);
  } catch {
    return NextResponse.json({ erro: "JSON inválido" }, { status: 400 });
  }

  await db.from("kiwify_integracoes").update({ ultimo_evento_em: new Date().toISOString() }).eq("user_id", integ.user_id);
  const venda = normalizarVenda(body);
  // Eventos que o painel não usa (pix gerado, recusada, carrinho...) recebem 200 para a Kiwify não repetir.
  if (!venda) return NextResponse.json({ ok: true, ignorado: true });

  const { error } = await db
    .from("vendas")
    .upsert({ ...venda, user_id: integ.user_id }, { onConflict: "user_id,order_id,evento", ignoreDuplicates: true });
  if (error) {
    console.error("kiwify webhook:", error.message);
    return NextResponse.json({ erro: "falha ao salvar" }, { status: 500 }); // a Kiwify tenta de novo
  }
  return NextResponse.json({ ok: true });
}
