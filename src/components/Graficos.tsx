"use client";

/* Gráficos simples em SVG, com tabela equivalente para leitores de tela. */

export function AnelIndice({
  valor,
  rotulo,
  tamanho = 180,
}: {
  valor: number;
  rotulo: string;
  tamanho?: number;
}) {
  const r = 70;
  const c = 2 * Math.PI * r;
  const cor = valor >= 65 ? "var(--verde)" : valor >= 40 ? "var(--ambar)" : "var(--vermelho)";
  return (
    <svg
      width={tamanho}
      height={tamanho}
      viewBox="0 0 180 180"
      role="img"
      aria-label={`Índice de evolução: ${valor} de 100, ${rotulo}`}
    >
      <circle cx="90" cy="90" r={r} fill="none" stroke="var(--linha)" strokeWidth="16" />
      <circle
        cx="90"
        cy="90"
        r={r}
        fill="none"
        stroke={cor}
        strokeWidth="16"
        strokeLinecap="round"
        strokeDasharray={`${(valor / 100) * c} ${c}`}
        transform="rotate(-90 90 90)"
      />
      <text
        x="90"
        y="92"
        textAnchor="middle"
        fontSize="44"
        fontWeight="700"
        fill="var(--tinta)"
        className="font-titulo"
      >
        {valor}
      </text>
      <text x="90" y="118" textAnchor="middle" fontSize="13" fill="var(--tinta-suave)">
        {rotulo}
      </text>
    </svg>
  );
}

export function BarraProgresso({
  valor,
  rotulo,
  detalhe,
}: {
  valor: number;
  rotulo: string;
  detalhe?: string;
}) {
  const v = Math.max(0, Math.min(100, valor));
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-semibold">{rotulo}</span>
        <span className="text-tinta-suave">{detalhe ?? `${v}%`}</span>
      </div>
      <div
        className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-linha"
        role="progressbar"
        aria-label={rotulo}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={v}
      >
        <div
          className="h-full rounded-full transition-[width] duration-700"
          style={{ width: `${v}%`, background: "var(--gradiente)" }}
        />
      </div>
    </div>
  );
}

export function GraficoBarras({
  dados,
  titulo,
  formatar = (v) => String(v),
  cor = "var(--destaque)",
}: {
  dados: { rotulo: string; valor: number }[];
  titulo: string;
  formatar?: (v: number) => string;
  cor?: string;
}) {
  const max = Math.max(1, ...dados.map((d) => d.valor));
  const largura = 560;
  const altura = 220;
  const base = altura - 28;
  const passo = largura / dados.length;
  return (
    <figure>
      <svg viewBox={`0 0 ${largura} ${altura}`} className="w-full" role="img" aria-label={titulo}>
        <line x1="0" x2={largura} y1={base} y2={base} stroke="var(--linha)" />
        {dados.map((d, i) => {
          const h = (d.valor / max) * (base - 24);
          const x = i * passo + passo * 0.2;
          return (
            <g key={i}>
              <rect x={x} y={base - h} width={passo * 0.6} height={h} rx="5" fill={cor} />
              {d.valor > 0 && (
                <text
                  x={x + passo * 0.3}
                  y={base - h - 6}
                  textAnchor="middle"
                  fontSize="12"
                  fill="var(--tinta-suave)"
                >
                  {formatar(d.valor)}
                </text>
              )}
              <text
                x={x + passo * 0.3}
                y={altura - 8}
                textAnchor="middle"
                fontSize="12"
                fill="var(--tinta-suave)"
              >
                {d.rotulo}
              </text>
            </g>
          );
        })}
      </svg>
      <TabelaAcessivel titulo={titulo} dados={dados.map((d) => [d.rotulo, formatar(d.valor)])} />
    </figure>
  );
}

export function GraficoLinha({
  dados,
  titulo,
}: {
  dados: { rotulo: string; valor: number }[];
  titulo: string;
}) {
  const largura = 560;
  const altura = 220;
  const topo = 16;
  const base = altura - 28;
  const esq = 34;
  if (dados.length === 0) return null;
  const x = (i: number) =>
    esq +
    (dados.length === 1 ? (largura - esq) / 2 : (i / (dados.length - 1)) * (largura - esq - 16));
  const y = (v: number) => base - (v / 100) * (base - topo);
  const caminho = dados.map((d, i) => `${i ? "L" : "M"}${x(i)} ${y(d.valor)}`).join(" ");
  return (
    <figure>
      <svg viewBox={`0 0 ${largura} ${altura}`} className="w-full" role="img" aria-label={titulo}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line
              x1={esq}
              x2={largura}
              y1={y(v)}
              y2={y(v)}
              stroke="var(--linha)"
              strokeDasharray={v ? "4 4" : undefined}
            />
            <text x={esq - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--tinta-suave)">
              {v}%
            </text>
          </g>
        ))}
        <path
          d={caminho}
          fill="none"
          stroke="var(--destaque)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {dados.map((d, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(d.valor)}
            r="5"
            fill="var(--superficie)"
            stroke="var(--destaque)"
            strokeWidth="2.5"
          />
        ))}
        {dados.map((d, i) =>
          dados.length <= 12 || i % Math.ceil(dados.length / 12) === 0 ? (
            <text
              key={`t${i}`}
              x={x(i)}
              y={altura - 8}
              textAnchor="middle"
              fontSize="11"
              fill="var(--tinta-suave)"
            >
              {d.rotulo}
            </text>
          ) : null,
        )}
      </svg>
      <TabelaAcessivel titulo={titulo} dados={dados.map((d) => [d.rotulo, `${d.valor}%`])} />
    </figure>
  );
}

function TabelaAcessivel({ titulo, dados }: { titulo: string; dados: string[][] }) {
  return (
    // sr-only no contêiner: numa <table> ele não encolhe, e a tabela alarga a página no celular
    <div className="sr-only">
      <table>
        <caption>{titulo}</caption>
        <tbody>
          {dados.map(([a, b], i) => (
            <tr key={i}>
              <th scope="row">{a}</th>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
