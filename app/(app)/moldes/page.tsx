import Link from "next/link";
import { getStyle } from "@/lib/styles";
import { requireUser } from "@/lib/supabase/server";

export default async function Moldes() {
  const { supabase } = await requireUser();
  const { data: moldes } = await supabase.from("moldes").select("id, nome, nicho, estilo_padrao, formato_padrao, produto_nome").order("nome");
  return (
    <div className="max-w-3xl">
      <div className="mb-2 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Moldes</h1>
        <Link href="/moldes/novo" className="btn">Novo molde</Link>
      </div>
      <p className="mb-6 text-muted">Um molde guarda o perfil de um canal: nicho, público, tom, estilo e o produto que ele vende. Use ao criar vídeos para não repetir tudo.</p>
      {(moldes ?? []).length === 0 ? (
        <p className="text-muted">Nenhum molde ainda.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-card">
          {moldes!.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Link href={`/moldes/${m.id}`} className="min-w-0 flex-1 hover:text-brand">
                <p className="truncate font-medium">{m.nome}</p>
                <p className="truncate text-xs text-muted">
                  {[m.nicho, getStyle(m.estilo_padrao).nome, m.formato_padrao === "short" ? "Short" : "Longo", m.produto_nome].filter(Boolean).join(" · ")}
                </p>
              </Link>
              <Link href={`/novo?molde=${m.id}`} className="btn-ghost text-sm">Criar vídeo</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
