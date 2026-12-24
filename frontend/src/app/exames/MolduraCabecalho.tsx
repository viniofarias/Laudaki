import type { ReactNode } from "react";
import estilos from "./exames.module.css";

interface Props {
  item?: string;
  // Situação do laudo, ao lado das ações.
  etiqueta?: ReactNode;
  acoes?: ReactNode;
  usuario: ReactNode;
}

// Só o visual, sem ler a sessão: serve também aos componentes do navegador.
export function MolduraCabecalho({ item, etiqueta, acoes, usuario }: Props) {
  return (
    <header className={`${estilos.cabecalho} ${etiqueta ? estilos.comEtiqueta : ""}`}>
      <span className={estilos.marca}>Laudaki</span>
      {item ? (
        <>
          <span className={estilos.divisorCabecalho} aria-hidden="true" />
          <span className={estilos.itemCabecalho}>{item}</span>
        </>
      ) : null}
      {etiqueta}
      <div className={estilos.usuario}>
        {acoes}
        {usuario}
      </div>
    </header>
  );
}
