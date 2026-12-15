"use client";

import { useMemo, useRef, useState } from "react";
import { caminhosNivel1, layoutMapa, ligacoesVisiveis, tiposPresentes } from "@/lib/layoutMapa";
import type { ConexaoMapa, NoMapa } from "@/lib/tipos";
import { BarraMapa, type VisaoMapa } from "./mapa/BarraMapa";
import { DetalheNo } from "./mapa/DetalheNo";
import { LegendaMapa, VisaoLista } from "./mapa/ListaMapa";
import { SvgMapa } from "./mapa/SvgMapa";
import { useExportarMapa, useRecolhidos } from "./mapa/useMapa";

export function MapaMental({
  raiz,
  titulo,
  resumo,
  conexoes = [],
  compacto = false,
}: {
  raiz: NoMapa;
  titulo: string;
  resumo?: string;
  conexoes?: ConexaoMapa[];
  compacto?: boolean; // pré-visualização do editor: sem resumo, legenda e exportação
}) {
  const { recolhidos, setRecolhidos, alternar } = useRecolhidos(raiz, compacto);
  const [visao, setVisao] = useState<VisaoMapa>("mapa");
  const [zoom, setZoom] = useState(1);
  const [ajustar, setAjustar] = useState(compacto); // largura do contêiner em vez do tamanho natural
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const { nos, largura, altura } = useMemo(() => layoutMapa(raiz, recolhidos), [raiz, recolhidos]);
  const tipos = useMemo(() => [...tiposPresentes(raiz)], [raiz]);
  const atual = nos.find((n) => n.caminho === selecionado);
  const pedirExportacao = useExportarMapa(svgRef, titulo, recolhidos, setRecolhidos);
  const ligacoes = ligacoesVisiveis(nos, conexoes);

  return (
    <div className="space-y-3">
      {!compacto && resumo && (
        <p className="rounded-2xl border-l-4 border-destaque bg-destaque-claro px-4 py-3 text-sm leading-relaxed">
          <span className="font-bold">Resumo: </span>
          {resumo}
        </p>
      )}

      <BarraMapa
        visao={visao}
        setVisao={setVisao}
        setZoom={setZoom}
        ajustar={ajustar}
        alternarAjustar={() => {
          setAjustar((v) => !v);
          setZoom(1);
        }}
        expandirTudo={() => setRecolhidos(new Set())}
        soRamosPrincipais={() => setRecolhidos(caminhosNivel1(raiz))}
        exportar={compacto ? undefined : pedirExportacao}
      />

      {!compacto && tipos.length > 0 && (
        <LegendaMapa tipos={tipos} comConexoes={conexoes.length > 0} />
      )}

      {visao === "lista" ? (
        <VisaoLista raiz={raiz} conexoes={conexoes} />
      ) : (
        <div className={`grid gap-3 ${atual && !compacto ? "lg:grid-cols-[1fr_18rem]" : ""}`}>
          <div
            className="overflow-auto rounded-2xl border border-linha bg-superficie"
            style={{ maxHeight: compacto ? "60vh" : "75vh" }}
          >
            <SvgMapa
              svgRef={svgRef}
              nos={nos}
              largura={largura}
              altura={altura}
              ligacoes={ligacoes}
              titulo={titulo}
              zoom={zoom}
              ajustar={ajustar}
              selecionado={selecionado}
              selecionar={setSelecionado}
              alternar={alternar}
            />
          </div>

          {atual && !compacto && (
            <DetalheNo atual={atual} alternar={alternar} fechar={() => setSelecionado(null)} />
          )}
        </div>
      )}
      {visao === "mapa" && !compacto && (
        <p className="text-sm text-tinta-suave">
          Clique em um tópico para ver a explicação; use o botão + / − para recolher ou expandir.
        </p>
      )}
    </div>
  );
}
