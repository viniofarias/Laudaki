import estilos from "./exames.module.css";

export function Cabecalho({ item }: { item?: string }) {
  return (
    <header className={estilos.cabecalho}>
      <span className={estilos.marca}>Laudaki</span>
      {item ? (
        <>
          <span className={estilos.divisorCabecalho} aria-hidden="true" />
          <span className={estilos.itemCabecalho}>{item}</span>
        </>
      ) : null}
    </header>
  );
}
