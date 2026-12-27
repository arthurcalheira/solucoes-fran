import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // O padrão é 1 MB. Cada chamada leva um grupo de até 6 prints (`src/lib/limites.ts`).
      // Na Vercel o teto real é 4,5 MB por requisição, e este valor não o sobe: fica igual
      // para o limite local falhar do mesmo jeito que em produção.
      bodySizeLimit: "4.5mb",
    },
  },
};

export default nextConfig;
