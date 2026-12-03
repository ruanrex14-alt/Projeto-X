"use client";

import { useActionState } from "react";
import type { Molde } from "@/lib/moldes";
import { FORMATOS, STYLES } from "@/lib/styles";
import { salvarMolde } from "../actions";

export function MoldeForm({ molde, canais }: { molde?: Molde; canais: { id: string; titulo: string }[] }) {
  const [state, action, pending] = useActionState(salvarMolde, undefined);
  const m = molde;
  return (
    <form action={action} className="mt-6 space-y-5">
      {m ? <input type="hidden" name="id" value={m.id} /> : null}
      <div>
        <label className="label" htmlFor="nome">Nome do molde</label>
        <input id="nome" name="nome" className="input" defaultValue={m?.nome} maxLength={80} required placeholder="Ex.: Canal de curiosidades do mar" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="nicho">Nicho</label>
          <input id="nicho" name="nicho" className="input" defaultValue={m?.nicho} maxLength={300} placeholder="Curiosidades sobre o oceano" />
        </div>
        <div>
          <label className="label" htmlFor="publico">Público</label>
          <input id="publico" name="publico" className="input" defaultValue={m?.publico} maxLength={300} placeholder="Jovens de 18 a 30 anos" />
        </div>
        <div>
          <label className="label" htmlFor="tom">Tom de voz</label>
          <input id="tom" name="tom" className="input" defaultValue={m?.tom} maxLength={300} placeholder="Curioso, leve, com humor" />
        </div>
        <div>
          <label className="label" htmlFor="idioma">Idioma</label>
          <input id="idioma" name="idioma" className="input" defaultValue={m?.idioma ?? "português do Brasil"} maxLength={60} />
        </div>
        <div>
          <label className="label" htmlFor="estilo_padrao">Estilo padrão</label>
          <select id="estilo_padrao" name="estilo_padrao" className="input" defaultValue={m?.estilo_padrao ?? STYLES[0].id}>
            {STYLES.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="formato_padrao">Formato padrão</label>
          <select id="formato_padrao" name="formato_padrao" className="input" defaultValue={m?.formato_padrao ?? FORMATOS[0].id}>
            {FORMATOS.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="canal_id">Canal do YouTube</label>
          <select id="canal_id" name="canal_id" className="input" defaultValue={m?.canal_id ?? ""}>
            <option value="">Nenhum</option>
            {canais.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
          </select>
        </div>
      </div>

      <fieldset className="card space-y-4">
        <legend className="px-1 text-sm font-semibold">Produto do canal (opcional)</legend>
        <p className="text-sm text-muted">A chamada e o link entram no fim da descrição de todo vídeo deste molde.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="produto_nome">Nome do produto</label>
            <input id="produto_nome" name="produto_nome" className="input" defaultValue={m?.produto_nome ?? ""} maxLength={120} placeholder="E-book Segredos do Mar" />
          </div>
          <div>
            <label className="label" htmlFor="produto_link">Link de venda</label>
            <input id="produto_link" name="produto_link" type="url" className="input" defaultValue={m?.produto_link ?? ""} placeholder="https://pay.kiwify.com.br/..." />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="kiwify_produto_id">ID do produto na Kiwify (para o painel de vendas)</label>
          <input id="kiwify_produto_id" name="kiwify_produto_id" className="input" defaultValue={m?.kiwify_produto_id ?? ""} maxLength={100} placeholder="Aparece na URL do produto na Kiwify" />
        </div>
        <div>
          <label className="label" htmlFor="produto_chamada">Chamada na descrição</label>
          <input id="produto_chamada" name="produto_chamada" className="input" defaultValue={m?.produto_chamada ?? ""} maxLength={300} placeholder="Quer ir mais fundo? Garanta o e-book:" />
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="observacoes">Observações para o roteiro</label>
        <textarea id="observacoes" name="observacoes" className="input" rows={3} maxLength={2000} defaultValue={m?.observacoes} placeholder="Sempre terminar com uma pergunta para os comentários…" />
      </div>
      {state?.erro ? <p className="rounded-lg border border-red-900 bg-red-950 p-3 text-sm text-red-200">{state.erro}</p> : null}
      <button className="btn" disabled={pending}>{pending ? "Salvando…" : "Salvar molde"}</button>
    </form>
  );
}
