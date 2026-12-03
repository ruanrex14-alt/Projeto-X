"use client";

import { useActionState, useState } from "react";
import { cssToObj } from "@/components/ui";
import { FORMATOS, STYLES } from "@/lib/styles";
import { criarVideo } from "../actions";

export function NovoVideoForm() {
  const [state, action, pending] = useActionState(criarVideo, undefined);
  const [estilo, setEstilo] = useState(STYLES[0].id);
  return (
    <form action={action} className="mt-6 space-y-6">
      <div>
        <label className="label" htmlFor="tema">Tema do vídeo</label>
        <input id="tema" name="tema" className="input" placeholder="Ex.: 5 curiosidades sobre o fundo do oceano" required minLength={3} maxLength={500} />
      </div>

      <fieldset>
        <legend className="label">Formato</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {FORMATOS.map((f, i) => (
            <label key={f.id} className="card flex cursor-pointer items-center gap-3 p-4 has-[:checked]:border-brand">
              <input type="radio" name="formato" value={f.id} defaultChecked={i === 0} className="accent-[var(--brand)]" />
              <span>{f.nome}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Estilo de edição</legend>
        <input type="hidden" name="estilo" value={estilo} />
        <div className="grid gap-3 sm:grid-cols-3">
          {STYLES.map((s) => (
            <button
              type="button"
              key={s.id}
              onClick={() => setEstilo(s.id)}
              className={`card p-3 text-left transition ${estilo === s.id ? "border-brand ring-1 ring-brand" : "hover:border-zinc-600"}`}
            >
              <div className="mb-2 flex aspect-video items-center justify-center rounded-md text-sm font-bold" style={cssToObj(s.previewCss)}>
                {s.nome.toUpperCase()}
              </div>
              <p className="font-semibold">{s.nome}</p>
              <p className="text-xs text-muted">{s.descricao}</p>
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="molde">Perfil do canal (opcional)</label>
        <textarea id="molde" name="molde" rows={3} maxLength={4000} className="input" placeholder="Nicho, público, tom de voz, o que o canal vende…" />
      </div>

      {state?.erro ? <p className="rounded-lg border border-red-900 bg-red-950 p-3 text-sm text-red-200">{state.erro}</p> : null}
      <button className="btn" disabled={pending}>{pending ? "Enviando…" : "Gerar vídeo"}</button>
    </form>
  );
}
