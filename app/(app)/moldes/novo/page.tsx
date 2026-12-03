import { requireUser } from "@/lib/supabase/server";
import { MoldeForm } from "../form";

export default async function NovoMolde() {
  const { supabase } = await requireUser();
  const { data: canais } = await supabase.from("youtube_channels").select("id, titulo").order("created_at");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold">Novo molde</h1>
      <MoldeForm canais={canais ?? []} />
    </div>
  );
}
