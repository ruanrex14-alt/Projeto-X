"use client";

import { useActionState } from "react";
import { salvarKiwify } from "../actions";

export function KiwifyTokenForm({ hint }: { hint: string | null }) {
  const [state, action, pending] = useActionState(salvarKiwify, undefined);
  return (
    <form action={action} className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input name="token" type="password" autoComplete="off" className="input" placeholder={hint ? `Token salvo (${hint}). Cole outro para trocar` : "Token do webhook da Kiwify"} />
        <button className="btn shrink-0" disabled={pending}>{pending ? "Salvando…" : "Salvar token"}</button>
      </div>
      {state?.erro ? <p className="text-sm text-red-300">{state.erro}</p> : null}
      {state?.ok ? <p className="text-sm text-emerald-300">{state.ok}</p> : null}
    </form>
  );
}
