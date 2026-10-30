/* Manchas de luz que flutuam devagar atrás do conteúdo. Puramente decorativo. */
export function FundoAnimado() {
  return (
    <div className="fundo-aurora" aria-hidden="true">
      <div className="mancha m1" />
      <div className="mancha m2" />
      <div className="mancha m3" />
      <div className="grade" />
    </div>
  );
}
