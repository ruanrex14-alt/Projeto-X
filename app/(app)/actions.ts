"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { encryptSecret, maskSecret } from "@/lib/crypto";
import { TEXT_MODELS } from "@/lib/catalog";
import { VOICE_PROVIDERS } from "@/lib/catalog";
import { FORMATOS, STYLES } from "@/lib/styles";
import { moldeParaPrompt, type Molde } from "@/lib/moldes";
import { requireUser } from "@/lib/supabase/server";

export type FormState = { erro?: string; ok?: string } | undefined;

export async function criarVideo(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  const tema = String(form.get("tema") ?? "").trim();
  const estilo = String(form.get("estilo") ?? "");
  const formato = String(form.get("formato") ?? "");
  let molde = String(form.get("molde") ?? "").trim() || null;
  const molde_id = String(form.get("molde_id") ?? "") || null;
  if (molde_id) {
    const { data: m } = await supabase.from("moldes").select("*").eq("id", molde_id).maybeSingle();
    if (!m) return { erro: "Molde não encontrado." };
    // O perfil do molde vai junto com o que o cliente escreveu só para este vídeo.
    molde = [moldeParaPrompt(m as Molde), molde].filter(Boolean).join("\n") || null;
  }
  if (tema.length < 3) return { erro: "Escreva o tema do vídeo." };
  if (!STYLES.some((s) => s.id === estilo)) return { erro: "Escolha um estilo." };
  if (!FORMATOS.some((f) => f.id === formato)) return { erro: "Escolha um formato." };

  const { data, error } = await supabase
    .from("videos")
    .insert({ user_id: user.id, tema: tema.slice(0, 500), estilo, formato, molde_id, molde: molde?.slice(0, 4000) ?? null })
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

export async function desconectarCanal(form: FormData) {
  const { supabase, user } = await requireUser();
  await supabase.from("youtube_channels").delete().eq("user_id", user.id).eq("id", String(form.get("id")));
  revalidatePath("/config");
}

export async function publicarVideo(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  const video_id = String(form.get("video_id") ?? "");
  const canal_id = String(form.get("canal_id") ?? "");
  const titulo = String(form.get("titulo") ?? "").trim();
  const descricao = String(form.get("descricao") ?? "").trim();
  const tags = String(form.get("tags") ?? "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 30);
  let privacidade = String(form.get("privacidade") ?? "");
  const publicarEmRaw = String(form.get("publicar_em") ?? "");
  const conteudo_sintetico = form.get("conteudo_sintetico") === "on";

  if (!canal_id) return { erro: "Escolha o canal." };
  if (titulo.length < 1 || titulo.length > 100) return { erro: "O título precisa ter de 1 a 100 caracteres." };
  if (descricao.length > 5000) return { erro: "A descrição passa de 5.000 caracteres." };
  if (/[<>]/.test(titulo + descricao)) return { erro: "O YouTube não aceita os caracteres < e > no título ou na descrição." };
  if (!["private", "unlisted", "public"].includes(privacidade)) return { erro: "Escolha a privacidade." };

  let publicar_em: string | null = null;
  if (publicarEmRaw) {
    const d = new Date(publicarEmRaw);
    if (Number.isNaN(d.getTime())) return { erro: "Data de agendamento inválida." };
    if (d.getTime() < Date.now() + 15 * 60 * 1000) return { erro: "Agende para pelo menos 15 minutos a partir de agora." };
    publicar_em = d.toISOString();
    privacidade = "private"; // o YouTube mantém privado até a hora marcada
  }

  const { error } = await supabase.from("publicacoes").insert({
    user_id: user.id, video_id, canal_id, titulo, descricao, tags, privacidade, publicar_em, conteudo_sintetico,
  });
  if (error) {
    if (error.code === "23505") return { erro: "Este vídeo já foi enviado ou está na fila de envio." };
    return { erro: "Não foi possível agendar o envio." };
  }
  revalidatePath(`/videos/${video_id}`);
  return { ok: publicar_em ? "Agendado. O envio ao YouTube começa em instantes." : "Enviando ao YouTube." };
}

function lerMolde(form: FormData) {
  const t = (k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max);
  const link = t("produto_link", 500);
  return {
    nome: t("nome", 80),
    nicho: t("nicho", 300),
    publico: t("publico", 300),
    tom: t("tom", 300),
    idioma: t("idioma", 60) || "português do Brasil",
    estilo_padrao: t("estilo_padrao", 20),
    formato_padrao: t("formato_padrao", 20),
    canal_id: t("canal_id", 40) || null,
    produto_nome: t("produto_nome", 120) || null,
    produto_link: link || null,
    produto_chamada: t("produto_chamada", 300) || null,
    observacoes: t("observacoes", 2000),
    kiwify_produto_id: t("kiwify_produto_id", 100) || null,
  };
}

function validarMolde(m: ReturnType<typeof lerMolde>): string | null {
  if (!m.nome) return "Dê um nome ao molde.";
  if (!STYLES.some((s) => s.id === m.estilo_padrao)) return "Escolha um estilo.";
  if (!FORMATOS.some((f) => f.id === m.formato_padrao)) return "Escolha um formato.";
  if (m.produto_link && !/^https:\/\/[^\s]+$/.test(m.produto_link)) return "O link do produto precisa começar com https://";
  return null;
}

export async function salvarMolde(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  const id = String(form.get("id") ?? "");
  const dados = lerMolde(form);
  const erro = validarMolde(dados);
  if (erro) return { erro };
  const { error } = id
    ? await supabase.from("moldes").update({ ...dados, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id)
    : await supabase.from("moldes").insert({ ...dados, user_id: user.id });
  if (error) return { erro: "Não foi possível salvar o molde." };
  revalidatePath("/moldes");
  redirect("/moldes");
}

export async function apagarMolde(form: FormData) {
  const { supabase, user } = await requireUser();
  await supabase.from("moldes").delete().eq("id", String(form.get("id"))).eq("user_id", user.id);
  revalidatePath("/moldes");
  redirect("/moldes");
}

export async function salvarKiwify(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await requireUser();
  const token = String(form.get("token") ?? "").trim();
  if (token.length < 6 || token.length > 200) return { erro: "Cole o token do webhook que aparece na Kiwify." };
  const { error } = await supabase
    .from("kiwify_integracoes")
    .upsert({ user_id: user.id, token: encryptSecret(token), token_hint: maskSecret(token) }, { onConflict: "user_id" });
  if (error) return { erro: "Não foi possível salvar o token." };
  revalidatePath("/vendas");
  return { ok: "Token salvo. Use o botão Testar webhook na Kiwify para conferir." };
}

/** Garante que o cliente tenha um endereço de webhook (criado na primeira visita ao painel). */
export async function garantirIntegracaoKiwify() {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("kiwify_integracoes").select("webhook_id, token_hint, ultimo_evento_em").maybeSingle();
  if (data) return data;
  const { data: nova } = await supabase.from("kiwify_integracoes").insert({ user_id: user.id }).select("webhook_id, token_hint, ultimo_evento_em").single();
  return nova;
}
