import { ALTURA_LINHA, ALTURA_SELO, LARGURA_NO, PAD_V, type NoPosicionado } from "@/lib/layoutMapa";
import { TIPOS_NO } from "@/lib/mapa";

/** Um tópico desenhado no SVG: caixa, selo do tipo, texto, marcador de explicação e botão +/−. */
export function NoSvg({
  n,
  ativo,
  selecionar,
  alternar,
}: {
  n: NoPosicionado;
  ativo: boolean;
  selecionar: (caminho: string | null) => void;
  alternar: (caminho: string) => void;
}) {
  const raizNo = n.profundidade === 0;
  const ramo = n.profundidade === 1;
  const tipo = n.no.tipo ? TIPOS_NO[n.no.tipo] : null;
  const topoTexto = PAD_V + 14 + (tipo ? ALTURA_SELO : 0);
  return (
    <g
      transform={`translate(${n.x} ${n.y})`}
      onClick={() => selecionar(ativo ? null : n.caminho)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selecionar(ativo ? null : n.caminho);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`${n.no.texto}${tipo ? `, ${tipo.rotulo}` : ""}${n.no.detalhe ? ", tem explicação" : ""}`}
      style={{ cursor: "pointer", outline: "none" }}
    >
      <rect
        width={LARGURA_NO}
        height={n.altura}
        rx={raizNo ? 18 : 12}
        fill={raizNo ? n.cor : ramo ? n.cor : "var(--superficie)"}
        fillOpacity={raizNo ? 1 : ramo ? 0.14 : 1}
        stroke={ativo ? "var(--tinta)" : n.cor}
        strokeWidth={ativo ? 2.5 : raizNo ? 0 : ramo ? 2 : 1.2}
      />
      {tipo && (
        <>
          <rect x={0} y={0} width={5} height={n.altura} rx={2.5} fill={tipo.cor} />
          <text
            x={14}
            y={PAD_V + 9}
            fontSize={9.5}
            fontWeight={700}
            letterSpacing={0.6}
            fill={tipo.cor}
          >
            {tipo.simbolo} {tipo.rotulo.toUpperCase()}
          </text>
        </>
      )}
      <text
        x={14}
        y={topoTexto}
        fontSize={raizNo ? 16 : ramo ? 14 : 13}
        fontWeight={raizNo || ramo ? 700 : 400}
        fill={raizNo ? "var(--sobre-destaque)" : "var(--tinta)"}
      >
        {n.linhas.map((l, i) => (
          <tspan key={i} x={14} dy={i === 0 ? 0 : ALTURA_LINHA}>
            {l}
          </tspan>
        ))}
      </text>
      {n.no.detalhe && !raizNo && (
        <circle
          cx={LARGURA_NO - 12}
          cy={10}
          r={3}
          fill={n.cor}
          aria-hidden="true"
          data-so-tela=""
        />
      )}
      {n.temFilhos && !raizNo && (
        <g
          transform={`translate(${LARGURA_NO} ${n.altura / 2})`}
          data-so-tela=""
          onClick={(e) => {
            e.stopPropagation();
            alternar(n.caminho);
          }}
          style={{ cursor: "pointer" }}
        >
          <circle r={10} fill="var(--superficie)" stroke={n.cor} strokeWidth={1.5} />
          <text textAnchor="middle" y={4.5} fontSize={14} fontWeight={700} fill={n.cor}>
            {n.recolhido ? "+" : "−"}
          </text>
        </g>
      )}
    </g>
  );
}
