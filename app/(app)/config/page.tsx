import { DEFAULT_TEXT_MODEL } from "@/lib/catalog";
import { requireUser } from "@/lib/supabase/server";
import { desconectarCanal } from "../actions";
import { ChaveForm, PreferenciasForm } from "./forms";

const SERVICOS = [
  { id: "anthropic", nome: "Anthropic (Claude)", uso: "Roteiro, título e descrição", link: "https://platform.claude.com/settings/keys" },
  { id: "elevenlabs", nome: "ElevenLabs", uso: "Voz da narração (recomendado)", link: "https://elevenlabs.io/app/settings/api-keys" },
  { id: "openai", nome: "OpenAI", uso: "Voz da narração (alternativa)", link: "https://platform.openai.com/api-keys" },
] as const;

const AVISOS: Record<string, { txt: string; ok?: boolean }> = {
  ok: { txt: "Canal conectado.", ok: true },
  erro: { txt: "Não foi possível conectar o canal. Tente de novo." },
  "sem-canal": { txt: "Essa conta Google não tem canal do YouTube. Crie o canal e tente de novo." },
  "sem-permissao": { txt: "O Google não liberou o acesso contínuo. Remova o Say em myaccount.google.com/permissions e conecte de novo." },
};

export default async function Config({ searchParams }: PageProps<"/config">) {
  const { youtube } = await searchParams;
  const aviso = typeof youtube === "string" ? AVISOS[youtube] : undefined;
  const { supabase } = await requireUser();
  const [{ data: keys }, { data: settings }, { data: canais }] = await Promise.all([
    supabase.from("api_keys").select("provider, hint, updated_at"),
    supabase.from("user_settings").select("*").maybeSingle(),
    supabase.from("youtube_channels").select("id, titulo, thumbnail_url").order("created_at"),
  ]);
  const byProvider = new Map((keys ?? []).map((k) => [k.provider, k]));

  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Configurações</h1>
        <p className="mt-1 text-muted">
          O Say não embute IA: você usa as suas próprias chaves e paga o uso direto ao serviço. As chaves ficam criptografadas e só o
          servidor de geração as lê.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Canais do YouTube</h2>
        {aviso ? <p className={`rounded-lg border p-3 text-sm ${aviso.ok ? "border-emerald-900 bg-emerald-950 text-emerald-200" : "border-red-900 bg-red-950 text-red-200"}`}>{aviso.txt}</p> : null}
        <div className="card space-y-3">
          {(canais ?? []).length === 0 ? <p className="text-sm text-muted">Nenhum canal conectado.</p> : null}
          {(canais ?? []).map((c) => (
            <div key={c.id} className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- avatar pequeno do Google */}
              {c.thumbnail_url ? <img src={c.thumbnail_url} alt="" className="h-8 w-8 rounded-full" /> : null}
              <span className="flex-1 font-medium">{c.titulo}</span>
              <form action={desconectarCanal}>
                <input type="hidden" name="id" value={c.id} />
                <button className="text-sm text-muted hover:text-red-300">Desconectar</button>
              </form>
            </div>
          ))}
          <a href="/youtube/conectar" className="btn-ghost">Conectar canal</a>
          <p className="text-xs text-muted">O Say pede só permissão para enviar vídeos e ler o nome do canal. Você pode revogar quando quiser na sua conta Google.</p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Chaves de API</h2>
        {SERVICOS.map((s) => (
          <ChaveForm key={s.id} provider={s.id} nome={s.nome} uso={s.uso} link={s.link} hint={byProvider.get(s.id)?.hint ?? null} />
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Preferências</h2>
        <PreferenciasForm
          textModel={settings?.text_model ?? DEFAULT_TEXT_MODEL}
          voiceProvider={settings?.voice_provider ?? "elevenlabs"}
          voiceId={settings?.voice_id ?? "JBFqnCBsd6RMkjVDRZzb"}
        />
      </section>
    </div>
  );
}
