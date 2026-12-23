"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { aplicarEntrada, criarLaudo } from "../../../motor/motor";
import type { EntradaMotor, Template } from "../../../motor/tipos";
import { montarConteudo } from "./conteudo";
import { regraDeDestaque } from "./destaque";
import type { ControleEditor } from "./EditorLaudo";
import { PainelEstruturas } from "./PainelEstruturas";
import estilos from "./laudo.module.css";

// O Quill usa `document` ao ser importado, então só pode ser carregado no navegador.
const EditorLaudo = dynamic(() => import("./EditorLaudo"), {
  ssr: false,
  loading: () => <p className={estilos.aviso}>Carregando editor...</p>,
});

export function AreaDeTrabalho({ template }: { template: Template }) {
  const [laudo, setLaudo] = useState(() => criarLaudo(template));
  const [conteudoInicial] = useState(() => montarConteudo(laudo));
  const [editor, setEditor] = useState<ControleEditor | null>(null);
  const [selecionada, setSelecionada] = useState(template.estruturas_anatomicas[0]?.identificador);

  function aplicar(entrada: EntradaMotor) {
    if (!editor) return;
    const novo = aplicarEntrada(laudo, entrada);
    editor.substituir(laudo, novo, entrada.estrutura_anatomica);
    setLaudo(novo);
  }

  function selecionar(estrutura: string) {
    if (estrutura === selecionada) return;
    setSelecionada(estrutura);
    editor?.rolarAte(estrutura);
  }

  return (
    <main className={estilos.areaDeTrabalho}>
      <h1 className="visually-hidden">Laudo: {template.nome}</h1>
      {selecionada ? <style>{regraDeDestaque(selecionada)}</style> : null}
      <PainelEstruturas
        laudo={laudo}
        identificador={selecionada}
        desabilitado={!editor}
        aoSelecionar={selecionar}
        aoAlterar={aplicar}
      />
      <section aria-label="Laudo" className={estilos.painelLaudo}>
        <EditorLaudo conteudo={conteudoInicial} aoMontar={setEditor} />
      </section>
    </main>
  );
}
