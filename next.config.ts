import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Evolução virou uma seção do Painel; links salvos continuam funcionando
  async redirects() {
    return [{ source: "/evolucao", destination: "/painel#evolucao", permanent: false }];
  },
};

export default nextConfig;
