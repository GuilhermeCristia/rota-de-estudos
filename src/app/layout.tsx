import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Fraunces } from "next/font/google";
import { Cabecalho } from "@/components/Cabecalho";
import { AvisoModoLocal } from "@/components/AvisoModoLocal";
import { Provedores } from "@/components/Provedores";
import "./globals.css";

const corpo = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--fonte-corpo",
  display: "swap",
});

const titulo = Fraunces({
  subsets: ["latin"],
  variable: "--fonte-titulo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Rota de Estudos — plano de estudos para universitários e concurseiros",
  description:
    "Monte seu plano de estudos, gere mapas mentais e questionários a partir de PDFs e acompanhe seu índice de evolução.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${corpo.variable} ${titulo.variable}`} suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        <a href="#conteudo" className="sr-only-focavel fixed left-4 top-4 z-50 rounded-lg bg-destaque px-4 py-2 font-semibold text-white">
          Pular para o conteúdo
        </a>
        <Provedores>
          <Cabecalho />
          <AvisoModoLocal />
          <main id="conteudo" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 outline-none">
            {children}
          </main>
          <footer className="mx-auto max-w-6xl px-4 pb-10 pt-4 text-sm text-tinta-suave">
            Rota de Estudos · feito para quem estuda com constância.
          </footer>
        </Provedores>
      </body>
    </html>
  );
}
