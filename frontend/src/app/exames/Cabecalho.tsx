import { Suspense } from "react";
import { exigirSessao } from "../../acesso/sessao";
import { MolduraCabecalho } from "./MolduraCabecalho";
import estilos from "./exames.module.css";

export function Cabecalho({ item }: { item?: string }) {
  return <MolduraCabecalho item={item} usuario={<Usuario />} />;
}

export function Usuario() {
  return (
    <>
      <Suspense fallback={null}>
        <NomeUsuario />
      </Suspense>
      {/* Formulário comum, sem Server Action: a página recarrega por inteiro e nenhuma tela
          anterior, com o laudo, fica guardada na memória do Next. */}
      <form action="/sair" method="post">
        <button type="submit" className={estilos.botaoCabecalho}>
          Sair
        </button>
      </form>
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
