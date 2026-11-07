import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: { ignoreDuringBuilds: true },
  // Evolução virou uma seção do Painel; links salvos continuam funcionando
  async redirects() {
    return [{ source: "/evolucao", destination: "/painel#evolucao", permanent: false }];
  },
};

export default nextConfig;
