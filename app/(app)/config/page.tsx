import { DEFAULT_TEXT_MODEL } from "@/lib/catalog";
import { requireUser } from "@/lib/supabase/server";
import { ChaveForm, PreferenciasForm } from "./forms";

const SERVICOS = [
  { id: "anthropic", nome: "Anthropic (Claude)", uso: "Roteiro, título e descrição", link: "https://platform.claude.com/settings/keys" },
  { id: "elevenlabs", nome: "ElevenLabs", uso: "Voz da narração (recomendado)", link: "https://elevenlabs.io/app/settings/api-keys" },
  { id: "openai", nome: "OpenAI", uso: "Voz da narração (alternativa)", link: "https://platform.openai.com/api-keys" },
] as const;

export default async function Config() {
  const { supabase } = await requireUser();
  const [{ data: keys }, { data: settings }] = await Promise.all([
    supabase.from("api_keys").select("provider, hint, updated_at"),
    supabase.from("user_settings").select("*").maybeSingle(),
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
