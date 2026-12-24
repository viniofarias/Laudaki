import { Suspense } from "react";
import { exigirSessao } from "../../acesso/sessao";
import { MenuLateral } from "./MenuLateral";
import { MolduraCabecalho } from "./MolduraCabecalho";
import estilos from "./exames.module.css";

export function Cabecalho({ item }: { item?: string }) {
  return <MolduraCabecalho item={item} usuario={<Usuario />} />;
}

export function Usuario({ confirmarSaida }: { confirmarSaida?: boolean }) {
  return (
    <>
      <Suspense fallback={null}>
        <NomeUsuario />
      </Suspense>
      <MenuLateral confirmarSaida={confirmarSaida} />
    </>
  );
}

async function NomeUsuario() {
  const { nome } = await exigirSessao();
  return (
    <>
      <span className={estilos.nomeUsuario} title={nome}>
        {nome}
      </span>
      <span className={estilos.divisorCabecalho} aria-hidden="true" />
    </>
  );
}
