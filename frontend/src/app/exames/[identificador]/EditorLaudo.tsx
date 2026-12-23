"use client";

import "quill/dist/quill.core.css";
import type { Op } from "quill";
import { useCallback, useState } from "react";
import { BarraFormatacao } from "./BarraFormatacao";
import Quill from "./quill";
import estilos from "./laudo.module.css";

export default function EditorLaudo({ conteudo }: { conteudo: Op[] }) {
  const [quill, setQuill] = useState<Quill | null>(null);

  const montar = useCallback(
    (folha: HTMLDivElement) => {
      // O Quill altera o elemento que recebe; um filho próprio permite descartá-lo na limpeza.
      const elemento = folha.appendChild(document.createElement("div"));
      const editor = new Quill(elemento);
      editor.root.setAttribute("role", "textbox");
      editor.root.setAttribute("aria-multiline", "true");
      editor.root.setAttribute("aria-label", "Texto do laudo");
      editor.setContents(conteudo);
      // Sem isto, o Ctrl+Z desfaria a inserção do laudo inicial.
      editor.history.clear();
      setQuill(editor);
      return () => {
        setQuill(null);
        elemento.remove();
      };
    },
    [conteudo],
  );

  return (
    <>
      <BarraFormatacao quill={quill} />
      <div ref={montar} className={estilos.folha} />
    </>
  );
}
