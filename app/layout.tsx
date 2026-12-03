import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Say: crie vídeos para o YouTube",
  description: "Roteiro, narração e edição do seu vídeo do YouTube em poucos minutos.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
