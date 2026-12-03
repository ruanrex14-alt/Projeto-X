import Link from "next/link";
import { AutoRefresh, StatusBadge } from "@/components/status";
import { getStyle } from "@/lib/styles";
import { requireUser } from "@/lib/supabase/server";

export default async function Painel() {
  const { supabase } = await requireUser();
  const [{ data: videos }, { data: keys }] = await Promise.all([
    supabase.from("videos").select("id, tema, titulo, estilo, formato, status, progresso, created_at").order("created_at", { ascending: false }).limit(50),
    supabase.from("api_keys").select("provider"),
  ]);
  const temChaves = (keys ?? []).some((k) => k.provider === "anthropic") && (keys ?? []).length >= 2;
  const emAndamento = (videos ?? []).some((v) => v.status === "na_fila" || v.status === "gerando");

  return (
    <div>
      <AutoRefresh ativo={emAndamento} />
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Meus vídeos</h1>
        <Link href="/novo" className="btn">Novo vídeo</Link>
      </div>

      {!temChaves ? (
        <div className="card mb-6 border-amber-900">
          <p className="font-semibold">Antes do primeiro vídeo, cadastre suas chaves.</p>
          <p className="mt-1 text-sm text-muted">O Say usa a sua chave do Claude para o roteiro e a sua chave de voz para a narração.</p>
          <Link href="/config" className="btn-ghost mt-3">Ir para Configurações</Link>
        </div>
      ) : null}

      {(videos ?? []).length === 0 ? (
        <p className="text-muted">Nenhum vídeo ainda.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-card">
          {videos!.map((v) => (
            <li key={v.id}>
              <Link href={`/videos/${v.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-white/5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{v.titulo ?? v.tema}</p>
                  <p className="text-xs text-muted">
                    {getStyle(v.estilo).nome} · {v.formato === "short" ? "Short" : "Longo"} · {new Date(v.created_at).toLocaleString("pt-BR")}
                  </p>
                </div>
                {v.status === "gerando" ? <span className="text-xs text-muted">{v.progresso}%</span> : null}
                <StatusBadge status={v.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
