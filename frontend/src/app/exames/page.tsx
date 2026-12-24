import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirSessao } from "../../acesso/sessao";
import { Cabecalho } from "./Cabecalho";
import { listarExames, NAO_AUTENTICADO } from "./exames";
import { SelecaoExame } from "./SelecaoExame";
import estilos from "./exames.module.css";

export const metadata: Metadata = {
  title: "Selecionar Exame · Laudaki",
};

export default function ExamesPage() {
  return (
    <>
      <Cabecalho item="Início" />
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
  // Ler a sessão também adia a consulta para a requisição: a API não está no ar durante o build.
  const { token } = await exigirSessao();
  const exames = await listarExames(token);

  if (exames === NAO_AUTENTICADO) redirect("/login");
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
