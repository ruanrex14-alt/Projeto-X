import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh, StatusBadge } from "@/components/status";
import { getStyle } from "@/lib/styles";
import { requireUser } from "@/lib/supabase/server";
import { PublicarForm } from "./publicar";

export default async function VideoPage({ params }: PageProps<"/videos/[id]">) {
  const { id } = await params;
  const { supabase } = await requireUser();
  const { data: v } = await supabase.from("videos").select("*").eq("id", id).maybeSingle();
  if (!v) notFound();

  let videoUrl: string | null = null;
  let thumbUrl: string | null = null;
  if (v.status === "pronto" && v.video_path) {
    const { data } = await supabase.storage.from("videos").createSignedUrls([v.video_path, v.thumb_path], 60 * 60);
    videoUrl = data?.[0]?.signedUrl ?? null;
    thumbUrl = data?.[1]?.signedUrl ?? null;
  }
  const [{ data: pubs }, { data: canais }] = await Promise.all([
    supabase.from("publicacoes").select("id, status, privacidade, publicar_em, youtube_video_id, erro, aviso, created_at").eq("video_id", id).order("created_at", { ascending: false }),
    supabase.from("youtube_channels").select("id, titulo").order("created_at"),
  ]);
  const { data: moldeDoVideo } = v.molde_id ? await supabase.from("moldes").select("canal_id").eq("id", v.molde_id).maybeSingle() : { data: null };
  const pubAtiva = (pubs ?? []).find((p) => p.status !== "erro");
  const pubErro = !pubAtiva ? (pubs ?? []).find((p) => p.status === "erro") : undefined;
  const andamento = v.status === "na_fila" || v.status === "gerando" || pubAtiva?.status === "na_fila" || pubAtiva?.status === "enviando";

  return (
    <div className="max-w-4xl">
      <AutoRefresh ativo={andamento} ms={3000} />
      <Link href="/painel" className="text-sm text-muted hover:text-foreground">← Meus vídeos</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">{v.titulo ?? v.tema}</h1>
        <StatusBadge status={v.status} />
      </div>
      <p className="mt-1 text-sm text-muted">
        {getStyle(v.estilo).nome} · {v.formato === "short" ? "Short" : "Longo"} · tema: {v.tema}
      </p>

      {andamento ? (
        <div className="card mt-6">
          <p className="font-medium">{v.status === "na_fila" ? "Na fila, já começa." : `Gerando: ${v.etapa ?? ""}`}</p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800">
            <div className="h-full bg-brand transition-all" style={{ width: `${Math.max(3, v.progresso)}%` }} />
          </div>
        </div>
      ) : null}

      {v.status === "erro" ? (
        <div className="card mt-6 border-red-900">
          <p className="font-semibold text-red-200">A geração falhou.</p>
          <p className="mt-1 text-sm text-muted">{v.erro}</p>
          <Link href="/novo" className="btn-ghost mt-3">Tentar de novo</Link>
        </div>
      ) : null}

      {v.status === "pronto" && videoUrl ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <video src={videoUrl} poster={thumbUrl ?? undefined} controls className={`w-full rounded-xl border border-line bg-black ${v.formato === "short" ? "mx-auto max-h-[70vh] w-auto" : ""}`} />
          <div className="space-y-4">
            <div className="card">
              <p className="label">Título</p>
              <p className="font-medium">{v.titulo}</p>
            </div>
            <div className="card">
              <p className="label">Descrição</p>
              <p className="whitespace-pre-line text-sm">{v.descricao}</p>
            </div>
            {v.tags?.length ? (
              <div className="card">
                <p className="label">Tags</p>
                <p className="text-sm">{v.tags.join(", ")}</p>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <a href={videoUrl} download className="btn">Baixar vídeo</a>
              {thumbUrl ? <a href={thumbUrl} download className="btn-ghost">Baixar thumbnail</a> : null}
            </div>
          </div>
        </div>
      ) : null}

      {v.status === "pronto" ? (
        <div className="mt-6">
          {pubAtiva ? (
            <div className="card">
              <h2 className="text-lg font-semibold">YouTube</h2>
              {pubAtiva.status === "enviado" ? (
                <p className="mt-2">
                  Enviado{pubAtiva.publicar_em ? `, publica em ${new Date(pubAtiva.publicar_em).toLocaleString("pt-BR")}` : ""}.{" "}
                  <a className="text-brand hover:underline" href={`https://studio.youtube.com/video/${pubAtiva.youtube_video_id}/edit`} target="_blank" rel="noreferrer">Abrir no YouTube Studio</a>
                </p>
              ) : (
                <p className="mt-2 text-muted">{pubAtiva.status === "na_fila" ? "Na fila de envio…" : "Enviando ao YouTube…"}</p>
              )}
              {pubAtiva.aviso ? <p className="mt-2 text-sm text-amber-200">{pubAtiva.aviso}</p> : null}
            </div>
          ) : (canais ?? []).length > 0 ? (
            <>
              {pubErro ? <p className="mb-3 rounded-lg border border-red-900 bg-red-950 p-3 text-sm text-red-200">O último envio falhou: {pubErro.erro}</p> : null}
              <PublicarForm videoId={v.id} canais={canais!} canalPadrao={moldeDoVideo?.canal_id ?? undefined} titulo={v.titulo ?? ""} descricao={v.descricao ?? ""} tags={v.tags ?? []} />
            </>
          ) : (
            <div className="card">
              <p className="font-semibold">Publicar no YouTube</p>
              <p className="mt-1 text-sm text-muted">Conecte seu canal para enviar ou agendar este vídeo direto daqui.</p>
              <a href="/youtube/conectar" className="btn mt-3">Conectar canal do YouTube</a>
            </div>
          )}
        </div>
      ) : null}

      {v.roteiro?.cenas ? (
        <details className="card mt-6">
          <summary className="cursor-pointer font-medium">Roteiro ({v.roteiro.cenas.length} cenas)</summary>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
            {v.roteiro.cenas.map((c: { destaque: string; narracao: string }, i: number) => (
              <li key={i}><span className="font-semibold">{c.destaque}</span>: {c.narracao}</li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}
