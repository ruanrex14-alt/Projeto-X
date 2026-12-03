import Link from "next/link";
import { notFound } from "next/navigation";
import type { Molde } from "@/lib/moldes";
import { requireUser } from "@/lib/supabase/server";
import { apagarMolde } from "../../actions";
import { MoldeForm } from "../form";

export default async function EditarMolde({ params }: PageProps<"/moldes/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const [{ data: molde }, { data: canais }] = await Promise.all([
    supabase.from("moldes").select("*").eq("id", id).maybeSingle(),
    supabase.from("youtube_channels").select("id, titulo").order("created_at"),
  ]);
  if (!molde) notFound();
  return (
    <div className="max-w-3xl">
      <Link href="/moldes" className="text-sm text-muted hover:text-foreground">← Moldes</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{molde.nome}</h1>
        <div className="flex gap-2">
          <Link href={`/novo?molde=${molde.id}`} className="btn">Criar vídeo</Link>
          <form action={apagarMolde}>
            <input type="hidden" name="id" value={molde.id} />
            <button className="btn-ghost text-red-300">Apagar</button>
          </form>
        </div>
      </div>
      <MoldeForm molde={molde as Molde} canais={canais ?? []} />
    </div>
  );
}
