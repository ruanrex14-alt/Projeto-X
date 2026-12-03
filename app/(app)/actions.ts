"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { encryptSecret, maskSecret } from "@/lib/crypto";
import { TEXT_MODELS } from "@/lib/catalog";
import { VOICE_PROVIDERS } from "@/lib/catalog";
import { FORMATOS, STYLES } from "@/lib/styles";
import { requireUser } from "@/lib/supabase/server";

export type FormState = { erro?: string; ok?: string } | undefined;

export async function criarVideo(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  const tema = String(form.get("tema") ?? "").trim();
  const estilo = String(form.get("estilo") ?? "");
  const formato = String(form.get("formato") ?? "");
  const molde = String(form.get("molde") ?? "").trim() || null;
  if (tema.length < 3) return { erro: "Escreva o tema do vídeo." };
  if (!STYLES.some((s) => s.id === estilo)) return { erro: "Escolha um estilo." };
  if (!FORMATOS.some((f) => f.id === formato)) return { erro: "Escolha um formato." };

  const { data, error } = await supabase
    .from("videos")
    .insert({ user_id: user.id, tema: tema.slice(0, 500), estilo, formato, molde: molde?.slice(0, 4000) ?? null })
    .select("id")
    .single();
  if (error) return { erro: error.message.includes("Limite") || error.message.includes("Espere") ? error.message : "Não foi possível criar o pedido." };
  redirect(`/videos/${data.id}`);
}

export async function salvarChave(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  const provider = String(form.get("provider") ?? "");
  const chave = String(form.get("chave") ?? "").trim();
  if (!["anthropic", "elevenlabs", "openai"].includes(provider)) return { erro: "Serviço inválido." };
  if (chave.length < 10) return { erro: "Cole a chave completa." };
  const { error } = await supabase.from("api_keys").upsert({
    user_id: user.id, provider, secret: encryptSecret(chave), hint: maskSecret(chave), updated_at: new Date().toISOString(),
  });
  if (error) return { erro: "Não foi possível salvar a chave." };
  revalidatePath("/config");
  return { ok: "Chave salva." };
}

export async function removerChave(form: FormData) {
  const { supabase, user } = await requireUser();
  await supabase.from("api_keys").delete().eq("user_id", user.id).eq("provider", String(form.get("provider")));
  revalidatePath("/config");
}

export async function salvarPreferencias(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  const text_model = String(form.get("text_model") ?? "");
  const voice_provider = String(form.get("voice_provider") ?? "");
  const voice_id = String(form.get("voice_id") ?? "").trim();
  if (!TEXT_MODELS.some((m) => m.id === text_model)) return { erro: "Modelo inválido." };
  if (!VOICE_PROVIDERS.some((v) => v.id === voice_provider)) return { erro: "Serviço de voz inválido." };
  if (!/^[A-Za-z0-9_-]{2,64}$/.test(voice_id)) return { erro: "ID de voz inválido." };
  const { error } = await supabase.from("user_settings").upsert({
    user_id: user.id, text_model, voice_provider, voice_id, updated_at: new Date().toISOString(),
  });
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/config");
  return { ok: "Preferências salvas." };
}
