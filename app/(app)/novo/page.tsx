import { NovoVideoForm } from "./form";

export default function Novo() {
  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold">Novo vídeo</h1>
      <p className="mt-1 text-muted">Escolha o tema, o formato e o estilo. O vídeo é gerado na nuvem e aparece em Meus vídeos.</p>
      <NovoVideoForm />
    </div>
  );
}
