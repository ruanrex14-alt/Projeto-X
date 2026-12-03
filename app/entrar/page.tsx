import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Logo } from "@/components/ui";
import { supabaseEnv } from "@/lib/supabase/env";
import { GoogleButton } from "./google-button";

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  await connection();
  if (!supabaseEnv()) redirect("/configurar");
  const { erro } = await searchParams;
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-10">
      <Logo />
      <h1 className="mt-8 text-2xl font-bold">Entre na sua conta</h1>
      <p className="mt-2 text-muted">Use sua conta Google. Cada cliente tem seu próprio espaço e suas próprias chaves.</p>
      {erro ? <p className="mt-4 rounded-lg border border-red-900 bg-red-950 p-3 text-sm text-red-200">Não foi possível entrar. Tente de novo.</p> : null}
      <div className="mt-6">
        <GoogleButton />
      </div>
    </main>
  );
}
