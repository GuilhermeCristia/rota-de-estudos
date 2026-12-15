import type { Ref } from "react";
import { curvaConexao, curvaRamo, ligacoesVisiveis, type NoPosicionado } from "@/lib/layoutMapa";
import { NoSvg } from "./NoSvg";

const MARGEM = 16;

/** Desenho do mapa: linhas pai→filho, conexões tracejadas entre ramos e os nós. */
export function SvgMapa({
  svgRef,
  nos,
  largura,
  altura,
  ligacoes,
  titulo,
  zoom,
  ajustar,
  selecionado,
  selecionar,
  alternar,
}: {
  svgRef: Ref<SVGSVGElement>;
  nos: NoPosicionado[];
  largura: number;
  altura: number;
  ligacoes: ReturnType<typeof ligacoesVisiveis>;
  titulo: string;
  zoom: number;
  ajustar: boolean;
  selecionado: string | null;
  selecionar: (caminho: string | null) => void;
  alternar: (caminho: string) => void;
}) {
  const larguraTotal = largura + (ligacoes.length ? 170 : 0); // espaço para as curvas das conexões
  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      width={ajustar ? `${100 * zoom}%` : (larguraTotal + MARGEM * 2) * zoom}
      height={ajustar ? undefined : (altura + MARGEM * 2) * zoom}
      viewBox={`${-MARGEM} ${-MARGEM} ${larguraTotal + MARGEM * 2} ${altura + MARGEM * 2}`}
      className="mapa-svg"
      role="img"
      aria-label={`Mapa mental: ${titulo}. Use a visualização em lista para navegar pelo conteúdo com leitor de tela.`}
      fontFamily="system-ui, sans-serif"
    >
      {nos
        .filter((n) => n.pai)
        .map((n) => (
          <path
            key={`l-${n.caminho}`}
            d={curvaRamo(n)}
            fill="none"
            stroke={n.cor}
            strokeWidth={n.profundidade === 1 ? 3 : 1.8}
            strokeOpacity={0.8}
          />
        ))}

      {ligacoes.map(({ c, de, para }, i) => {
        const { d, mx, my } = curvaConexao(de, para);
        return (
          <g key={`c-${i}`}>
            <path
              d={d}
              fill="none"
              stroke="var(--tinta-suave)"
              strokeWidth={1.4}
              strokeDasharray="5 4"
              markerEnd="url(#seta)"
            />
            <text
              x={mx}
              y={my}
              textAnchor="middle"
              fontSize={11}
              fontStyle="italic"
              fill="var(--tinta-suave)"
              stroke="var(--superficie)"
              strokeWidth={4}
              paintOrder="stroke"
            >
              {c.rotulo}
            </text>
          </g>
        );
      })}
      <defs>
        <marker
          id="seta"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 z" fill="var(--tinta-suave)" />
        </marker>
      </defs>

      {nos.map((n) => (
        <NoSvg
          key={n.caminho}
          n={n}
          ativo={selecionado === n.caminho}
          selecionar={selecionar}
          alternar={alternar}
        />
      ))}
    </svg>
  );
}
