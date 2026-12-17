import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { listarExames } from "./exames";
import { SelecaoExame } from "./SelecaoExame";
import estilos from "./exames.module.css";

export const metadata: Metadata = {
  title: "Selecionar Exame · Laudaki",
};

const cabecalho = (
  <header className={estilos.cabecalho}>
    <span className={estilos.marca}>Laudaki</span>
    <span className={estilos.divisorCabecalho} aria-hidden="true" />
    <span className={estilos.itemCabecalho}>Início</span>
  </header>
);

export default function ExamesPage() {
  return (
    <>
      {cabecalho}
      <main className={`container ${estilos.conteudo}`}>
        <div className="mb-4 mb-md-5">
          <h1 className={estilos.titulo}>Selecionar Exame</h1>
          <p className={estilos.subtitulo}>
            Escolha o tipo de exame para iniciar a parametrização do laudo.
          </p>
        </div>
        <Suspense fallback={<p className={estilos.semResultado}>Carregando exames...</p>}>
          <ListaExames />
        </Suspense>
      </main>
    </>
  );
}

async function ListaExames() {
  // Adia a consulta para a requisição: a API não está no ar durante o build.
  await connection();
  const exames = await listarExames();

  if (exames === null) {
    return (
      <p className={estilos.semResultado}>
        Não foi possível carregar os exames. Tente novamente em instantes.
      </p>
    );
  }
  if (exames.length === 0) {
    return <p className={estilos.semResultado}>Nenhum exame disponível no momento.</p>;
  }
  return <SelecaoExame exames={exames} />;
}
