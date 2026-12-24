import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirSessao } from "../../acesso/sessao";
import { Cabecalho } from "../exames/Cabecalho";
import { NAO_AUTENTICADO } from "../exames/exames";
import estilos from "../exames/exames.module.css";
import { consultarLaudos, SEM_FILTROS } from "./laudos";
import { ListaLaudos } from "./ListaLaudos";

export const metadata: Metadata = {
  title: "Laudos · Laudaki",
};

export default function LaudosPage() {
  return (
    <>
      <Cabecalho item="Laudos" />
      <main className={`container ${estilos.conteudo}`}>
        <div className="mb-4 mb-md-5">
          <h1 className={estilos.titulo}>Laudos</h1>
          <p className={estilos.subtitulo}>Consulte os laudos que você salvou.</p>
        </div>
        <Suspense fallback={<p className={estilos.semResultado}>Carregando laudos...</p>}>
          <PrimeiraPagina />
        </Suspense>
      </main>
    </>
  );
}

async function PrimeiraPagina() {
  const { token } = await exigirSessao();
  const inicial = await consultarLaudos(SEM_FILTROS, 1, token);

  if (inicial === NAO_AUTENTICADO) redirect("/login");
  return <ListaLaudos inicial={inicial} />;
}
