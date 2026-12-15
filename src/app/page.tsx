import Link from "next/link";
import { ChamadaFinal } from "@/components/ChamadaFinal";

const RECURSOS = [
  {
    titulo: "Plano que se adapta a você",
    texto:
      "Informe suas matérias, pesos e horas disponíveis. O cronograma semanal é montado e se ajusta às provas que estão chegando.",
    icone: "M4 6h16M4 12h10M4 18h7M17 15l2 2 4-4",
  },
  {
    titulo: "Mapa mental a partir do PDF",
    texto:
      "Envie a apostila, o slide da aula ou a lei seca. O texto vira um mapa mental navegável, que também pode ser lido como lista.",
    icone:
      "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M5 5l4.5 4.5M19 5l-4.5 4.5M5 19l4.5-4.5M19 19l-4.5-4.5",
  },
  {
    titulo: "Questionários automáticos",
    texto:
      "Do mesmo PDF saem questões de múltipla escolha, no estilo de banca ou de prova da faculdade, com correção e explicação.",
    icone:
      "M9 9a3 3 0 1 1 4 2.8c-.6.3-1 .9-1 1.6V14M12 18h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20",
  },
  {
    titulo: "Índice de evolução",
    texto:
      "Uma nota de 0 a 100 que combina constância, meta de horas e acertos, para você saber se está no caminho certo.",
    icone: "M3 20h18M6 16l4-5 3 3 5-7M18 7h-3M18 7v3",
  },
];

const PASSOS = [
  { n: "1", titulo: "Monte o plano", texto: "Perfil, matérias e horas livres. Dois minutos." },
  { n: "2", titulo: "Estude com foco", texto: "Siga os blocos do dia e registre as sessões." },
  { n: "3", titulo: "Meça e ajuste", texto: "Questionários e índice mostram onde reforçar." },
];

const MARCOS = [
  { x: 60, y: 250, t: "Plano" },
  { x: 150, y: 150, t: "PDF" },
  { x: 270, y: 200, t: "Mapa" },
  { x: 350, y: 95, t: "Questões" },
];

export default function Inicio() {
  return (
    <div className="space-y-24">
      <section className="grid items-center gap-12 pt-6 md:grid-cols-[1.15fr_1fr]">
        <div className="space-y-7">
          <p className="surgir etiqueta border border-destaque/25 bg-destaque-claro text-destaque-forte">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-destaque" />
            Para universitários e concurseiros
          </p>
          <h1
            className="surgir font-titulo text-[2.6rem] leading-[1.04] font-extrabold tracking-tight sm:text-6xl sm:leading-[1.02]"
            style={{ animationDelay: "80ms" }}
          >
            Estude com <span className="texto-gradiente">rota definida</span>, do PDF à aprovação.
          </h1>
          <p
            className="surgir max-w-xl text-lg text-tinta-suave"
            style={{ animationDelay: "160ms" }}
          >
            Organize sua rotina, transforme materiais em mapas mentais e questões, e acompanhe sua
            evolução semana a semana.
          </p>
          <div className="surgir flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
            <Link href="/plano" className="btn-primario min-h-13 px-7 text-lg">
              Montar meu plano
              <span aria-hidden="true">→</span>
            </Link>
            <Link href="/gerar" className="btn-secundario min-h-13 px-7 text-lg">
              Enviar um PDF
            </Link>
          </div>
          <ul
            className="surgir flex flex-wrap gap-x-6 gap-y-2 text-sm text-tinta-suave"
            style={{ animationDelay: "320ms" }}
          >
            {["Gratuito", "Funciona sem cadastro", "Acessível"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <circle cx="8" cy="8" r="8" fill="var(--verde-claro)" />
                  <path
                    d="M4.5 8.2l2.2 2.2 4.8-4.8"
                    stroke="var(--verde)"
                    strokeWidth="1.8"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <figure
          className="surgir relative"
          style={{ animationDelay: "200ms" }}
          aria-label="Ilustração: a rota de estudos do plano à aprovação"
        >
          <div
            className="cartao relative overflow-hidden p-4 sm:p-5"
            style={{ boxShadow: "var(--sombra-forte)" }}
          >
            <svg viewBox="0 0 420 320" className="w-full" role="img" aria-labelledby="rota-titulo">
              <title id="rota-titulo">
                Rota que passa por Plano, PDF, Mapa e Questões até chegar à Aprovação
              </title>
              <defs>
                <linearGradient id="rota-grad" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0" stopColor="var(--destaque)" />
                  <stop offset="1" stopColor="var(--ambar)" />
                </linearGradient>
              </defs>
              <path
                d="M60 250 C 90 190, 110 160, 150 150 S 230 210, 270 200 S 330 110, 350 95 S 380 50, 380 45"
                stroke="var(--linha)"
                strokeWidth="10"
                fill="none"
                strokeLinecap="round"
              />
              <path
                className="rota-desenhada"
                style={{ ["--comprimento" as string]: 600 }}
                d="M60 250 C 90 190, 110 160, 150 150 S 230 210, 270 200 S 330 110, 350 95 S 380 50, 380 45"
                stroke="url(#rota-grad)"
                strokeWidth="5"
                fill="none"
                strokeLinecap="round"
              />
              {MARCOS.map((m, i) => (
                <g key={m.t} className="surgir" style={{ animationDelay: `${500 + i * 450}ms` }}>
                  <circle
                    cx={m.x}
                    cy={m.y}
                    r="11"
                    fill="var(--superficie)"
                    stroke="var(--destaque)"
                    strokeWidth="3"
                  />
                  <circle cx={m.x} cy={m.y} r="4" fill="var(--destaque)" />
                  <rect
                    x={m.x - 34}
                    y={m.y + 17}
                    width="68"
                    height="24"
                    rx="12"
                    fill="var(--destaque-claro)"
                  />
                  <text
                    x={m.x}
                    y={m.y + 33}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="700"
                    fill="var(--destaque-forte)"
                  >
                    {m.t}
                  </text>
                </g>
              ))}
              <g>
                <circle
                  className="pulsar"
                  cx="380"
                  cy="45"
                  r="16"
                  fill="var(--ambar)"
                  opacity="0.5"
                />
                <circle cx="380" cy="45" r="14" fill="var(--ambar)" />
                <path
                  d="M374 45l4 4 8-8"
                  stroke="var(--superficie)"
                  strokeWidth="2.6"
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <text
                  x="300"
                  y="30"
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="800"
                  fill="var(--ambar)"
                >
                  Aprovação
                </text>
              </g>
            </svg>
          </div>

          <div
            className="cartao surgir absolute -bottom-6 left-3 flex items-center gap-3 rounded-2xl px-4 py-3 md:-left-8"
            style={{ animationDelay: "900ms", boxShadow: "var(--sombra-forte)" }}
          >
            <span className="font-titulo text-3xl font-extrabold text-verde">82</span>
            <span className="text-sm leading-tight">
              <span className="block font-bold">Índice de evolução</span>
              <span className="text-tinta-suave">Bom ritmo</span>
            </span>
          </div>
          <div
            className="cartao surgir absolute -top-5 right-3 rounded-2xl px-4 py-2.5 sm:-right-3 xl:-right-5"
            style={{ animationDelay: "1100ms", boxShadow: "var(--sombra-forte)" }}
          >
            <span className="text-sm">
              <span className="font-titulo text-xl font-extrabold text-ambar">12</span>{" "}
              <span className="font-semibold">dias seguidos</span>
            </span>
          </div>
        </figure>
      </section>

      <section aria-labelledby="recursos" className="space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="sobrelinha">Ferramentas</p>
          <h2 id="recursos" className="font-titulo text-3xl font-bold tracking-tight sm:text-4xl">
            Tudo o que você precisa, em um só caminho
          </h2>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2">
          {RECURSOS.map((r) => (
            // o <li> recebe o hover e fica parado; só o cartão interno sobe (senão, com o mouse
            // na borda, o cartão sai de baixo do cursor e o hover entra em loop)
            <li key={r.titulo} className="group">
              <div className="cartao h-full transition duration-200 group-hover:-translate-y-1 group-hover:border-destaque/40">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-destaque-claro text-destaque transition group-hover:scale-110">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={r.icone} />
                  </svg>
                </span>
                <h3 className="mt-4 font-titulo text-xl font-bold">{r.titulo}</h3>
                <p className="mt-1.5 text-tinta-suave">{r.texto}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="como" className="space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="sobrelinha">Como funciona</p>
          <h2 id="como" className="font-titulo text-3xl font-bold tracking-tight sm:text-4xl">
            Três passos, toda semana
          </h2>
        </div>
        <ol className="grid gap-4 md:grid-cols-3">
          {PASSOS.map((p) => (
            <li key={p.n} className="relative pl-16">
              <span
                aria-hidden="true"
                className="absolute top-0 left-0 inline-flex h-12 w-12 items-center justify-center rounded-2xl font-titulo text-xl font-extrabold text-white"
                style={{ background: "linear-gradient(135deg, #5b3df5, #8a3ffc)" }}
              >
                {p.n}
              </span>
              <h3 className="font-titulo text-lg font-bold">{p.titulo}</h3>
              <p className="text-tinta-suave">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="perfis" className="grid gap-4 md:grid-cols-2">
        <h2 id="perfis" className="sr-only">
          Perfis
        </h2>
        <div className="cartao relative overflow-hidden">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-destaque" />
          <p className="sobrelinha">Faculdade</p>
          <h3 className="mt-1 font-titulo text-2xl font-bold">Universitário</h3>
          <p className="mt-2 text-tinta-suave">
            Cadastre as disciplinas do semestre com a data de cada prova. Quem tem prova próxima
            ganha mais tempo no cronograma automaticamente.
          </p>
        </div>
        <div className="cartao relative overflow-hidden">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-ambar" />
          <p className="sobrelinha text-ambar">Concurso</p>
          <h3 className="mt-1 font-titulo text-2xl font-bold">Concurseiro</h3>
          <p className="mt-2 text-tinta-suave">
            Use os pesos do edital, conte os dias até a prova e alterne blocos de teoria, questões e
            revisão, com questões no estilo das bancas.
          </p>
        </div>
      </section>

      <ChamadaFinal />
    </div>
  );
}
