import type { Metadata } from "next";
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

export default async function ExamesPage() {
  const exames = await listarExames();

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
        <SelecaoExame exames={exames} />
      </main>
    </>
  );
}
