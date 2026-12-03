import Link from "next/link";
import { headers } from "next/headers";
import { formatarReais } from "@/lib/kiwify";
import { requireUser } from "@/lib/supabase/server";
import { garantirIntegracaoKiwify } from "../actions";
import { KiwifyTokenForm } from "./token-form";

const PERIODOS = [
  { id: "7", nome: "7 dias" },
  { id: "30", nome: "30 dias" },
  { id: "90", nome: "90 dias" },
];

type Venda = { order_id: string; evento: string; produto_id: string | null; produto_nome: string | null; valor_centavos: number; liquido_centavos: number; ocorrido_em: string };

/** Fora do componente: a regra de pureza do React não aceita Date.now() durante o render. */
function inicioDoPeriodo(dias: number) {
  return new Date(Date.now() - dias * 86400000).toISOString();
}

function somar(vendas: Venda[]) {
  const aprov = vendas.filter((v) => v.evento === "aprovada");
  const devol = vendas.filter((v) => v.evento !== "aprovada");
  return {
    qtd: aprov.length,
    bruto: aprov.reduce((s, v) => s + v.valor_centavos, 0),
    liquido: aprov.reduce((s, v) => s + v.liquido_centavos, 0) - devol.reduce((s, v) => s + v.liquido_centavos, 0),
    devolvido: devol.reduce((s, v) => s + v.valor_centavos, 0),
    qtdDevol: devol.length,
  };
}

export default async function Vendas({ searchParams }: PageProps<"/vendas">) {
  const { p } = await searchParams;
  const dias = PERIODOS.some((x) => x.id === p) ? Number(p) : 30;
  const { supabase } = await requireUser();
  const integ = await garantirIntegracaoKiwify();
  const desde = inicioDoPeriodo(dias);
  const [{ data: vendasRaw }, { data: moldes }] = await Promise.all([
    supabase.from("vendas").select("order_id, evento, produto_id, produto_nome, valor_centavos, liquido_centavos, ocorrido_em").gte("ocorrido_em", desde).order("ocorrido_em", { ascending: false }).limit(5000),
    supabase.from("moldes").select("nome, kiwify_produto_id").not("kiwify_produto_id", "is", null),
  ]);
  const vendas = (vendasRaw ?? []) as Venda[];
  const total = somar(vendas);

  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const urlWebhook = integ ? `${origem}/api/kiwify/${integ.webhook_id}` : null;

  const moldePorProduto = new Map<string, string>((moldes ?? []).map((m) => [m.kiwify_produto_id as string, m.nome as string]));
  type Grupo = { nome: string; canal: string | null; vendas: Venda[] };
  const grupos = new Map<string, Grupo>();
  for (const v of vendas) {
    const chave = v.produto_id ?? v.produto_nome ?? "sem-produto";
    const g: Grupo = grupos.get(chave) ?? { nome: v.produto_nome ?? "Produto sem nome", canal: v.produto_id ? moldePorProduto.get(v.produto_id) ?? null : null, vendas: [] };
    g.vendas.push(v);
    grupos.set(chave, g);
  }
  const porProduto = [...grupos.values()].map((g) => ({ ...g, t: somar(g.vendas) })).sort((a, b) => b.t.bruto - a.t.bruto);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Vendas</h1>
        <nav className="flex gap-1 rounded-lg border border-line p-1 text-sm">
          {PERIODOS.map((x) => (
            <Link key={x.id} href={`/vendas?p=${x.id}`} className={`rounded-md px-3 py-1 ${Number(x.id) === dias ? "bg-card font-semibold text-brand" : "text-muted hover:text-foreground"}`}>
              {x.nome}
            </Link>
          ))}
        </nav>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Numero titulo="Vendas aprovadas" valor={String(total.qtd)} />
        <Numero titulo="Faturamento bruto" valor={formatarReais(total.bruto)} />
        <Numero titulo="Líquido (já sem devoluções)" valor={formatarReais(total.liquido)} destaque />
        <Numero titulo="Reembolsos e chargebacks" valor={`${formatarReais(total.devolvido)} (${total.qtdDevol})`} />
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Por produto</h2>
        {porProduto.length === 0 ? (
          <p className="text-muted">Nenhuma venda nesse período.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="bg-card text-left text-muted">
                <tr>
                  <th className="px-4 py-2 font-medium">Produto</th>
                  <th className="px-4 py-2 font-medium">Canal (molde)</th>
                  <th className="px-4 py-2 text-right font-medium">Vendas</th>
                  <th className="px-4 py-2 text-right font-medium">Bruto</th>
                  <th className="px-4 py-2 text-right font-medium">Líquido</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {porProduto.map((g) => (
                  <tr key={g.nome + g.canal}>
                    <td className="px-4 py-2">{g.nome}</td>
                    <td className="px-4 py-2 text-muted">{g.canal ?? "—"}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{g.t.qtd}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatarReais(g.t.bruto)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{formatarReais(g.t.liquido)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">Para ver o canal, coloque o ID do produto da Kiwify no molde correspondente.</p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Últimos eventos</h2>
        {vendas.length === 0 ? null : (
          <ul className="divide-y divide-line rounded-xl border border-line bg-card text-sm">
            {vendas.slice(0, 20).map((v) => (
              <li key={v.order_id + v.evento} className="flex flex-wrap items-center gap-3 px-4 py-2">
                <span className="w-36 text-muted">{new Date(v.ocorrido_em).toLocaleString("pt-BR")}</span>
                <span className="flex-1">{v.produto_nome ?? "Produto"}</span>
                <span className={v.evento === "aprovada" ? "text-emerald-300" : "text-red-300"}>
                  {v.evento === "aprovada" ? "Aprovada" : v.evento === "reembolsada" ? "Reembolso" : "Chargeback"}
                </span>
                <span className="w-24 text-right tabular-nums">{formatarReais(v.valor_centavos)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card space-y-3">
        <h2 className="text-lg font-semibold">Conectar a Kiwify</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>Na Kiwify, vá em Apps &gt; Webhooks e crie um webhook.</li>
          <li>Cole o endereço abaixo e marque os eventos Compra aprovada, Compra reembolsada e Chargeback.</li>
          <li>Copie o token que a Kiwify mostrar e cole aqui embaixo.</li>
        </ol>
        {urlWebhook ? <code className="block break-all rounded-lg bg-black/40 p-3 text-sm">{urlWebhook}</code> : null}
        <KiwifyTokenForm hint={integ?.token_hint ?? null} />
        <p className="text-xs text-muted">
          {integ?.ultimo_evento_em ? `Último aviso recebido: ${new Date(integ.ultimo_evento_em).toLocaleString("pt-BR")}.` : "Nenhum aviso recebido ainda."}
        </p>
      </section>
    </div>
  );
}

function Numero({ titulo, valor, destaque }: { titulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="card">
      <p className="text-sm text-muted">{titulo}</p>
      <p className={`mt-1 text-2xl font-bold tabular-nums ${destaque ? "text-brand" : ""}`}>{valor}</p>
    </div>
  );
}
