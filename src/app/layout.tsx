import type { Metadata } from "next";
import Link from "next/link";
import { Atkinson_Hyperlegible, Bricolage_Grotesque, Pixelify_Sans } from "next/font/google";
import { Cabecalho } from "@/components/Cabecalho";
import { AvisoModoLocal } from "@/components/AvisoModoLocal";
import { FundoAnimado } from "@/components/FundoAnimado";
import { Provedores } from "@/components/Provedores";
import "./globals.css";

const corpo = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--fonte-corpo",
  display: "swap",
});

const titulo = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--fonte-titulo",
  display: "swap",
});

const pixel = Pixelify_Sans({
  subsets: ["latin"],
  variable: "--fonte-pixel",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Rota de Estudos — plano de estudos para universitários e concurseiros",
  description:
    "Monte seu plano de estudos, gere mapas mentais e questionários a partir de PDFs e acompanhe seu índice de evolução.",
};

/* Aplica tema/contraste/escala antes da primeira pintura (evita o "flash" claro). Mesma regra de Provedores. */
const SCRIPT_TEMA = `try{var p=JSON.parse(localStorage.getItem("plano-estudos:preferencias")||"null")||{};var h=document.documentElement;h.dataset.tema=p.tema||(matchMedia("(prefers-color-scheme: dark)").matches?"escuro":"claro");h.dataset.contraste=p.contraste||"normal";if(p.escala)h.style.setProperty("--escala-fonte",String(p.escala))}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${corpo.variable} ${titulo.variable} ${pixel.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="min-h-screen overflow-x-clip antialiased">
        <a
          href="#conteudo"
          className="sr-only-focavel fixed top-4 left-4 z-50 rounded-xl bg-destaque px-4 py-2 font-semibold text-sobre-destaque"
        >
          Pular para o conteúdo
        </a>
        <FundoAnimado />
        <Provedores>
          <Cabecalho />
          <AvisoModoLocal />
          <main
            id="conteudo"
            tabIndex={-1}
            className="mx-auto max-w-6xl px-4 py-8 outline-none sm:py-10"
          >
            {children}
          </main>
          <footer className="mx-auto mt-8 max-w-6xl px-4 pb-10">
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-linha pt-6 text-sm text-tinta-suave">
              <p>
                <span className="font-titulo font-bold text-tinta">Rota de Estudos</span> · feito
                para quem estuda com constância.
              </p>
              <nav aria-label="Rodapé" className="flex gap-4">
                <Link href="/plano" className="hover:text-tinta">
                  Plano
                </Link>
                <Link href="/painel" className="hover:text-tinta">
                  Painel
                </Link>
                <Link href="/perfil" className="hover:text-tinta">
                  Perfil
                </Link>
              </nav>
            </div>
            <p className="mt-3 text-xs text-tinta-suave">
              Rota de Estudos · por Guilherme Cristian ·{" "}
              <a
                href="https://github.com/GuilhermeCristia/plano-de-estudos"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-tinta"
              >
                Código aberto (MIT)
                <span className="sr-only"> (abre em nova aba)</span>
              </a>
            </p>
          </footer>
        </Provedores>
      </body>
    </html>
  );
}
