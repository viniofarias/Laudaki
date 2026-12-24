import { Suspense } from "react";
import { exigirSessao } from "../../acesso/sessao";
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
      <div className={estilos.usuario}>
        <Suspense fallback={null}>
          <NomeUsuario />
        </Suspense>
        {/* Formulário comum, sem Server Action: a página recarrega por inteiro e nenhuma tela
            anterior, com o laudo, fica guardada na memória do Next. */}
        <form action="/sair" method="post">
          <button type="submit" className={estilos.botaoSair}>
            Sair
          </button>
        </form>
      </div>
    </header>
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
