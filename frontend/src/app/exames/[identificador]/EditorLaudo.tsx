"use client";

import "quill/dist/quill.core.css";
import type { Op } from "quill";
import { memo, useCallback, useState } from "react";
import type { Laudo } from "../../../motor/motor";
import { BarraFormatacao } from "./BarraFormatacao";
import { substituirTrechos, trechoDe, trechosAlterados, trechosPresentes } from "./conteudo";
import Quill from "./quill";
import estilos from "./laudo.module.css";

export interface ControleEditor {
  substituir(anterior: Laudo, novo: Laudo, estrutura: string): void;
  // Só rola com formulário e laudo lado a lado, e se o trecho estiver fora da área visível.
  rolarAte(estrutura: string): void;
  // Lê o editor no momento da chamada; o React não guarda cópia do texto digitado.
  lerConteudo(): Op[];
}

// Mesmo limite de laudo.module.css.
const LADO_A_LADO = "(min-width: 1200px)";

interface Props {
  conteudo: Op[];
  // Recebe `null` quando o editor é desmontado. Deve ter identidade estável.
  aoMontar: (controle: ControleEditor | null) => void;
}

function criarControle(editor: Quill): ControleEditor {
  const editadosPeloUsuario = new Set<string>();
  editor.on("text-change", (_mudanca, antes, origem) => {
    if (origem !== "user") return;
    for (const trecho of trechosAlterados(antes.ops, editor.getContents().ops)) {
      editadosPeloUsuario.add(trecho);
    }
  });

  return {
    substituir(anterior, novo, estrutura) {
      const atual = editor.getContents().ops;
      const { mudanca, trechos } = substituirTrechos(atual, anterior, novo, estrutura);
      const presentes = trechosPresentes(atual);
      editor.updateContents(mudanca, "api");
      // O histórico guarda posições: desfazer uma edição de trecho substituído, ou de trecho
      // apagado por inteiro, devolveria o texto antigo no lugar errado do laudo.
      const historicoInvalido = [...editadosPeloUsuario].some(
        (trecho) => trechos.includes(trecho) || !presentes.has(trecho),
      );
      if (historicoInvalido) {
        editor.history.clear();
        editadosPeloUsuario.clear();
      }
    },
    rolarAte(estrutura) {
      if (!window.matchMedia(LADO_A_LADO).matches) return;
      const linhas = [...editor.root.querySelectorAll<HTMLElement>("[data-trecho]")];
      const primeiraLinha = (secao: "analise" | "opiniao") =>
        linhas.find((linha) => linha.dataset.trecho === trechoDe(secao, estrutura));
      // A rolagem suave, e a exceção de `prefers-reduced-motion`, vêm do Bootstrap.
      (primeiraLinha("analise") ?? primeiraLinha("opiniao"))?.scrollIntoView({ block: "nearest" });
    },
    lerConteudo: () => editor.getContents().ops,
  };
}

function EditorLaudo({ conteudo, aoMontar }: Props) {
  const [quill, setQuill] = useState<Quill | null>(null);

  const montar = useCallback(
    (folha: HTMLDivElement) => {
      // O Quill altera o elemento que recebe; um filho próprio permite descartá-lo na limpeza.
      const elemento = folha.appendChild(document.createElement("div"));
      const editor = new Quill(elemento, {
        // O Ctrl+Z desfaz só o digitado, não o que vem do formulário.
        modules: { history: { userOnly: true } },
      });
      editor.root.setAttribute("role", "textbox");
      editor.root.setAttribute("aria-multiline", "true");
      editor.root.setAttribute("aria-label", "Texto do laudo");
      editor.setContents(conteudo);
      // Sem isto, o Ctrl+Z desfaria a inserção do laudo inicial.
      editor.history.clear();
      setQuill(editor);
      aoMontar(criarControle(editor));
      return () => {
        setQuill(null);
        aoMontar(null);
        elemento.remove();
      };
    },
    [conteudo, aoMontar],
  );

  return (
    <>
      <BarraFormatacao quill={quill} />
      <div ref={montar} className={estilos.folha} />
    </>
  );
}

// O formulário altera o texto direto no Quill; o componente não precisa renderizar de novo.
export default memo(EditorLaudo);
