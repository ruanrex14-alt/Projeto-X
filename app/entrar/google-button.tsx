"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function GoogleButton() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  return (
    <button
      className="btn w-full"
      disabled={loading}
      onClick={async () => {
        setLoading(true);
        const supabase = createClient();
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${window.location.origin}/auth/callback?next=/painel` },
        });
        if (error) {
          setLoading(false);
          router.push("/entrar?erro=1");
        }
      }}
    >
      {loading ? "Abrindo o Google…" : "Entrar com Google"}
    </button>
  );
}
