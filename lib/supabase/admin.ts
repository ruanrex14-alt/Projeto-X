import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Cliente com a service role, só para rotas sem usuário logado (webhooks). Ignora o RLS: use com cuidado. */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, key, { auth: { persistSession: false } });
}
