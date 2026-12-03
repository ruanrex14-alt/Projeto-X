import { NextResponse, type NextRequest } from "next/server";
import { encryptSecret } from "@/lib/crypto";
import { requireUser } from "@/lib/supabase/server";
import { exchangeCode, getMyChannels } from "@/lib/youtube";

export async function GET(request: NextRequest) {
  const { supabase, user } = await requireUser();
  const { searchParams, origin } = request.nextUrl;
  const voltar = (q: string) => {
    const res = NextResponse.redirect(`${origin}/config?youtube=${q}`);
    res.cookies.delete({ name: "yt_oauth_state", path: "/youtube" });
    return res;
  };
  const state = searchParams.get("state");
  const code = searchParams.get("code");
  if (!code || !state || state !== request.cookies.get("yt_oauth_state")?.value) return voltar("erro");

  try {
    const tokens = await exchangeCode(code, `${origin}/youtube/callback`);
    if (!tokens.refresh_token) return voltar("sem-permissao");
    const canais = await getMyChannels(tokens.access_token);
    if (canais.length === 0) return voltar("sem-canal");
    const secret = encryptSecret(tokens.refresh_token);
    const { error } = await supabase.from("youtube_channels").upsert(
      canais.map((c) => ({ user_id: user.id, channel_id: c.id, titulo: c.titulo, thumbnail_url: c.thumbnail, refresh_token: secret })),
      { onConflict: "user_id,channel_id" },
    );
    if (error) throw error;
    return voltar("ok");
  } catch (e) {
    console.error("youtube callback:", e instanceof Error ? e.message : e);
    return voltar("erro");
  }
}
