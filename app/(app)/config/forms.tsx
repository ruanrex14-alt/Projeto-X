"use client";

import { useActionState, useState } from "react";
import { TEXT_MODELS } from "@/lib/catalog";
import { VOICE_PROVIDERS } from "@/lib/catalog";
import { removerChave, salvarChave, salvarPreferencias, type FormState } from "../actions";

function Msg({ state }: { state: FormState }) {
  if (state?.erro) return <p className="text-sm text-red-300">{state.erro}</p>;
  if (state?.ok) return <p className="text-sm text-emerald-300">{state.ok}</p>;
  return null;
}

export function ChaveForm(p: { provider: string; nome: string; uso: string; link: string; hint: string | null }) {
  const [state, action, pending] = useActionState(salvarChave, undefined);
  return (
    <div className="card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="font-semibold">{p.nome}</p>
          <p className="text-sm text-muted">{p.uso}</p>
        </div>
        <a href={p.link} target="_blank" rel="noreferrer" className="text-sm text-brand hover:underline">Onde pego a chave?</a>
      </div>
      {p.hint ? (
        <div className="mt-3 flex items-center gap-3 text-sm">
          <span className="rounded bg-zinc-800 px-2 py-1 font-mono">{p.hint}</span>
          <form action={removerChave}>
            <input type="hidden" name="provider" value={p.provider} />
            <button className="text-muted hover:text-red-300">Remover</button>
          </form>
        </div>
      ) : null}
      <form action={action} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="provider" value={p.provider} />
        <input name="chave" type="password" autoComplete="off" className="input" placeholder={p.hint ? "Trocar a chave" : "Cole a chave aqui"} />
        <button className="btn shrink-0" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
      </form>
      <div className="mt-2"><Msg state={state} /></div>
    </div>
  );
}

export function PreferenciasForm(p: { textModel: string; voiceProvider: string; voiceId: string }) {
  const [state, action, pending] = useActionState(salvarPreferencias, undefined);
  const [provider, setProvider] = useState(p.voiceProvider);
  const vozes = VOICE_PROVIDERS.find((v) => v.id === provider)?.vozes ?? [];
  return (
    <form action={action} className="card space-y-4">
      <div>
        <label className="label" htmlFor="text_model">Modelo do roteiro</label>
        <select id="text_model" name="text_model" defaultValue={p.textModel} className="input">
          {TEXT_MODELS.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="voice_provider">Serviço de voz</label>
        <select id="voice_provider" name="voice_provider" value={provider} onChange={(e) => setProvider(e.target.value)} className="input">
          {VOICE_PROVIDERS.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="voice_id">Voz</label>
        <input id="voice_id" name="voice_id" list="vozes" key={provider} defaultValue={provider === p.voiceProvider ? p.voiceId : vozes[0]?.id} className="input" />
        <datalist id="vozes">
          {vozes.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
        </datalist>
        <p className="mt-1 text-xs text-muted">Escolha da lista ou cole o ID de outra voz do serviço.</p>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={pending}>{pending ? "Salvando…" : "Salvar preferências"}</button>
        <Msg state={state} />
      </div>
    </form>
  );
}
