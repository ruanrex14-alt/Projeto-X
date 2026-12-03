import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/supabase/server";
import { buildAuthUrl } from "@/lib/youtube";

// Começa a autorização do Google para postar no canal do cliente.
export async function GET(request: NextRequest) {
  await requireUser();
  const state = randomBytes(24).toString("base64url");
  const redirectUri = `${request.nextUrl.origin}/youtube/callback`;
  const res = NextResponse.redirect(buildAuthUrl(redirectUri, state));
  res.cookies.set("yt_oauth_state", state, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", maxAge: 600, path: "/youtube" });
  return res;
}
