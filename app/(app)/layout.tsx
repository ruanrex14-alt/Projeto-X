import Link from "next/link";
import { Logo } from "@/components/ui";
import { requireUser } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { user } = await requireUser();
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Logo />
          <nav className="order-last -mx-4 flex w-full gap-4 overflow-x-auto whitespace-nowrap px-4 pb-1 text-sm sm:order-none sm:mx-0 sm:w-auto sm:px-0 sm:pb-0">
            <Link href="/painel" className="hover:text-brand">Meus vídeos</Link>
            <Link href="/novo" className="hover:text-brand">Novo vídeo</Link>
            <Link href="/moldes" className="hover:text-brand">Moldes</Link>
            <Link href="/vendas" className="hover:text-brand">Vendas</Link>
            <Link href="/config" className="hover:text-brand">Configurações</Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm text-muted">
            <span className="hidden sm:inline">{user.email}</span>
            <form action="/sair" method="post">
              <button className="hover:text-foreground">Sair</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
