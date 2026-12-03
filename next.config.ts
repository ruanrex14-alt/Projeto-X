import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Páginas do app dependem do usuário logado: renderização dinâmica padrão.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
