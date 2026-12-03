"use client";

import { useActionState, useState } from "react";
import { publicarVideo } from "../../actions";

type Canal = { id: string; titulo: string };

export function PublicarForm(p: { videoId: string; canais: Canal[]; canalPadrao?: string; titulo: string; descricao: string; tags: string[] }) {
  const [state, action, pending] = useActionState(publicarVideo, undefined);
  const [agendar, setAgendar] = useState(false);
  const [local, setLocal] = useState("");
  // datetime-local não tem fuso: convertemos no navegador para o horário de quem está agendando.
  const iso = local ? new Date(local).toISOString() : "";

  if (state?.ok) return <p className="card border-emerald-900 text-emerald-200">{state.ok}</p>;

  return (
    <form action={action} className="card space-y-4">
      <h2 className="text-lg font-semibold">Publicar no YouTube</h2>
      <input type="hidden" name="video_id" value={p.videoId} />
      <div>
        <label className="label" htmlFor="canal_id">Canal</label>
        <select id="canal_id" name="canal_id" className="input" defaultValue={p.canalPadrao ?? p.canais[0]?.id}>
          {p.canais.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="titulo">Título</label>
        <input id="titulo" name="titulo" className="input" defaultValue={p.titulo} maxLength={100} required />
      </div>
      <div>
        <label className="label" htmlFor="descricao">Descrição</label>
        <textarea id="descricao" name="descricao" className="input" rows={5} defaultValue={p.descricao} maxLength={5000} />
      </div>
      <div>
        <label className="label" htmlFor="tags">Tags (separadas por vírgula)</label>
        <input id="tags" name="tags" className="input" defaultValue={p.tags.join(", ")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="privacidade">Privacidade</label>
          <select id="privacidade" name="privacidade" className="input" defaultValue="private" disabled={agendar}>
            <option value="private">Privado</option>
            <option value="unlisted">Não listado</option>
            <option value="public">Público</option>
          </select>
          {agendar ? <input type="hidden" name="privacidade" value="private" /> : null}
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={agendar} onChange={(e) => setAgendar(e.target.checked)} /> Agendar publicação
          </label>
          {agendar ? (
            <>
              <input type="datetime-local" className="input mt-1" value={local} onChange={(e) => setLocal(e.target.value)} required />
              <input type="hidden" name="publicar_em" value={iso} />
            </>
          ) : null}
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="conteudo_sintetico" className="mt-1" />
        <span>
          Este vídeo tem pessoas, lugares ou cenas realistas criados por IA.
          <span className="block text-xs text-muted">O YouTube pede esse aviso nesses casos. Narração sintética sozinha costuma não precisar.</span>
        </span>
      </label>
      {state?.erro ? <p className="rounded-lg border border-red-900 bg-red-950 p-3 text-sm text-red-200">{state.erro}</p> : null}
      <button className="btn" disabled={pending}>{pending ? "Enviando…" : agendar ? "Agendar no YouTube" : "Enviar ao YouTube"}</button>
    </form>
  );
}
