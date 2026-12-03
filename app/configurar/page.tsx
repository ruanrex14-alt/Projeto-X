import { Logo } from "@/components/ui";

// Mostrada quando o Supabase ainda não foi configurado no .env.local.
export default function Configurar() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-10">
      <Logo />
      <h1 className="mt-8 text-2xl font-bold">Falta configurar o Supabase</h1>
      <p className="mt-2 text-muted">
        Copie <code>.env.example</code> para <code>.env.local</code>, preencha as chaves do seu projeto Supabase e reinicie o
        servidor. O passo a passo completo está no README.
      </p>
    </main>
  );
}
