import Link from "next/link";
import { STYLES } from "@/lib/styles";
import { Logo, cssToObj } from "@/components/ui";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-10 sm:px-6">
      <header className="flex items-center justify-between">
        <Logo />
        <Link href="/entrar" className="btn-ghost">Entrar</Link>
      </header>

      <section className="py-16 sm:py-24">
        <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-brand">Para editores e quem está começando no YouTube</p>
        <h1 className="max-w-3xl text-4xl font-bold leading-tight sm:text-6xl">Do tema ao vídeo pronto, em minutos.</h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">
          Você escolhe o tema e o estilo. O Say escreve o roteiro, narra e edita o vídeo na nuvem, usando as suas próprias
          chaves de IA. Você revisa antes de publicar.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/entrar" className="btn">Começar com Google</Link>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Estilos de edição</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {STYLES.map((s) => (
            <div key={s.id} className="card">
              <div className="mb-3 flex aspect-video items-center justify-center rounded-lg text-lg font-bold" style={cssToObj(s.previewCss)}>
                {s.nome.toUpperCase()}
              </div>
              <h3 className="font-semibold">{s.nome}</h3>
              <p className="text-sm text-muted">{s.descricao}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-auto pt-16 text-sm text-muted">Say · protótipo</footer>
    </main>
  );
}

