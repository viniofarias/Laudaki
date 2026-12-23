"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { criarLaudo } from "../../../motor/motor";
import type { Template } from "../../../motor/tipos";
import { montarConteudo } from "./conteudo";
import { PainelEstruturas } from "./PainelEstruturas";
import estilos from "./laudo.module.css";

// O Quill usa `document` ao ser importado, então só pode ser carregado no navegador.
const EditorLaudo = dynamic(() => import("./EditorLaudo"), {
  ssr: false,
  loading: () => <p className={estilos.aviso}>Carregando editor...</p>,
});

export function AreaDeTrabalho({ template }: { template: Template }) {
  const [conteudoInicial] = useState(() => montarConteudo(criarLaudo(template)));

  return (
    <main className={estilos.areaDeTrabalho}>
      <h1 className="visually-hidden">Laudo: {template.nome}</h1>
      <PainelEstruturas estruturas={template.estruturas_anatomicas} />
      <section aria-label="Laudo" className={estilos.painelLaudo}>
        <EditorLaudo conteudo={conteudoInicial} />
      </section>
    </main>
  );
}
