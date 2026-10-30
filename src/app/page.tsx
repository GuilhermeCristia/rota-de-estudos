import Link from "next/link";

const RECURSOS = [
  {
    titulo: "Plano que se adapta a você",
    texto: "Informe suas matérias, pesos e horas disponíveis. O cronograma semanal é montado e se ajusta às provas que estão chegando.",
  },
  {
    titulo: "Mapa mental a partir do PDF",
    texto: "Envie a apostila, o slide da aula ou a lei seca. O texto vira um mapa mental navegável, que também pode ser lido como lista.",
  },
  {
    titulo: "Questionários automáticos",
    texto: "Do mesmo PDF saem questões de múltipla escolha, no estilo de banca ou de prova da faculdade, com correção e explicação.",
  },
  {
    titulo: "Índice de evolução",
    texto: "Uma nota de 0 a 100 que combina constância, meta de horas e acertos, para você saber se está no caminho certo.",
  },
];

export default function Inicio() {
  return (
    <div className="space-y-16">
      <section className="grid items-center gap-10 pt-4 md:grid-cols-[1.2fr_1fr]">
        <div className="space-y-6">
          <p className="etiqueta bg-ambar-claro text-ambar">Para universitários e concurseiros</p>
          <h1 className="font-titulo text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Estude com rota definida, do PDF à aprovação.
          </h1>
          <p className="max-w-xl text-lg text-tinta-suave">
            Organize sua rotina, transforme materiais em mapas mentais e questões, e acompanhe sua evolução semana a semana.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/plano" className="btn-primario px-6 text-lg">
              Montar meu plano
            </Link>
            <Link href="/materiais" className="btn-secundario px-6 text-lg">
              Enviar um PDF
            </Link>
          </div>
        </div>

        <figure className="cartao relative overflow-hidden" aria-label="Exemplo de mapa mental">
          <svg viewBox="0 0 360 240" className="w-full" role="img" aria-labelledby="exemplo-mapa">
            <title id="exemplo-mapa">Mapa mental de exemplo: Direito Administrativo com Princípios, Atos e Licitações</title>
            {[
              [70, 50, "Princípios"],
              [70, 190, "Licitações"],
              [290, 50, "Atos"],
              [290, 190, "Agentes"],
            ].map(([x, y, t]) => (
              <g key={t as string}>
                <path d={`M180 120 C ${(180 + (x as number)) / 2} 120, ${(180 + (x as number)) / 2} ${y}, ${x} ${y}`} stroke="var(--destaque)" strokeWidth="2.5" fill="none" />
                <rect x={(x as number) - 50} y={(y as number) - 17} width="100" height="34" rx="17" fill="var(--destaque-claro)" stroke="var(--destaque)" />
                <text x={x as number} y={(y as number) + 5} textAnchor="middle" fontSize="13" fill="var(--tinta)" fontWeight="700">
                  {t}
                </text>
              </g>
            ))}
            <rect x="110" y="98" width="140" height="44" rx="22" fill="var(--destaque)" />
            <text x="180" y="125" textAnchor="middle" fontSize="14" fill="var(--papel)" fontWeight="700">
              Dir. Administrativo
            </text>
          </svg>
          <figcaption className="mt-2 text-center text-sm text-tinta-suave">Gerado a partir de uma apostila em PDF</figcaption>
        </figure>
      </section>

      <section aria-labelledby="recursos" className="space-y-6">
        <h2 id="recursos" className="font-titulo text-2xl font-semibold">
          O que você encontra aqui
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {RECURSOS.map((r, i) => (
            <li key={r.titulo} className="cartao">
              <p className="font-titulo text-3xl text-ambar" aria-hidden="true">
                0{i + 1}
              </p>
              <h3 className="mt-2 text-lg font-bold">{r.titulo}</h3>
              <p className="mt-1 text-tinta-suave">{r.texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="perfis" className="grid gap-4 md:grid-cols-2">
        <h2 id="perfis" className="sr-only">
          Perfis
        </h2>
        <div className="cartao border-l-4 border-l-destaque">
          <h3 className="font-titulo text-xl font-semibold">Universitário</h3>
          <p className="mt-2 text-tinta-suave">
            Cadastre as disciplinas do semestre com a data de cada prova. Quem tem prova próxima ganha mais tempo no cronograma
            automaticamente.
          </p>
        </div>
        <div className="cartao border-l-4 border-l-ambar">
          <h3 className="font-titulo text-xl font-semibold">Concurseiro</h3>
          <p className="mt-2 text-tinta-suave">
            Use os pesos do edital, conte os dias até a prova e alterne blocos de teoria, questões e revisão, com questões no
            estilo das bancas.
          </p>
        </div>
      </section>
    </div>
  );
}
