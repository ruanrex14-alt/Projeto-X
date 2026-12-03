import { requireUser } from "@/lib/supabase/server";
import { NovoVideoForm } from "./form";

export default async function Novo({ searchParams }: PageProps<"/novo">) {
  const { molde } = await searchParams;
  const { supabase } = await requireUser();
  const { data: moldes } = await supabase.from("moldes").select("id, nome, estilo_padrao, formato_padrao").order("nome");
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold">Novo vídeo</h1>
      <p className="mt-1 text-muted">Escolha o tema, o formato e o estilo. O vídeo é gerado na nuvem e aparece em Meus vídeos.</p>
      <NovoVideoForm moldes={moldes ?? []} moldeInicial={typeof molde === "string" ? molde : undefined} />
    </div>
  );
}
