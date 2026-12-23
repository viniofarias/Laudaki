"use client";

import type Quill from "quill";
import { useEffect, useState, type ReactNode } from "react";
import estilos from "./laudo.module.css";

type Botao = { rotulo: string; formato: string; valor: string | true; icone: ReactNode };

function linhasDoIcone(caminho: string): ReactNode {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d={caminho} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

const GRUPOS: Botao[][] = [
  [
    { rotulo: "Negrito", formato: "bold", valor: true, icone: <b>N</b> },
    { rotulo: "Itálico", formato: "italic", valor: true, icone: <i>I</i> },
    { rotulo: "Sublinhado", formato: "underline", valor: true, icone: <u>S</u> },
  ],
  [
    {
      rotulo: "Lista numerada",
      formato: "list",
      valor: "ordered",
      icone: (
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M7 4h7M7 12h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <text x="1" y="6.5" fontSize="7" fontWeight="700" fill="currentColor">
            1
          </text>
          <text x="1" y="14.5" fontSize="7" fontWeight="700" fill="currentColor">
            2
          </text>
        </svg>
      ),
    },
    {
      rotulo: "Lista com marcadores",
      formato: "list",
      valor: "bullet",
      icone: linhasDoIcone("M2.5 3.5h.01M2.5 8h.01M2.5 12.5h.01M6 3.5h8M6 8h8M6 12.5h8"),
    },
  ],
  [
    // À esquerda é o padrão do Quill: corresponde à ausência do formato.
    {
      rotulo: "Alinhar à esquerda",
      formato: "align",
      valor: "",
      icone: linhasDoIcone("M2 3.5h12M2 8h7M2 12.5h10"),
    },
    {
      rotulo: "Centralizar",
      formato: "align",
      valor: "center",
      icone: linhasDoIcone("M2 3.5h12M4.5 8h7M3 12.5h10"),
    },
    {
      rotulo: "Alinhar à direita",
      formato: "align",
      valor: "right",
      icone: linhasDoIcone("M2 3.5h12M7 8h7M4 12.5h10"),
    },
    {
      rotulo: "Justificar",
      formato: "align",
      valor: "justify",
      icone: linhasDoIcone("M2 3.5h12M2 8h12M2 12.5h12"),
    },
  ],
];

export function BarraFormatacao({ quill }: { quill: Quill | null }) {
  // Formatos na posição do cursor.
  const [formatos, setFormatos] = useState<Record<string, unknown>>({});

  useEffect(() => {
    if (!quill) return;
    const atualizar = () => {
      const selecao = quill.getSelection();
      if (selecao) setFormatos(quill.getFormat(selecao));
    };
    quill.on("editor-change", atualizar);
    return () => {
      quill.off("editor-change", atualizar);
    };
  }, [quill]);

  function aplicar(formato: string, valor: unknown) {
    quill?.format(formato, valor, "user");
  }

  return (
    <div role="toolbar" aria-label="Formatação do laudo" className={estilos.barra}>
      <select
        aria-label="Estilo do parágrafo"
        className={estilos.seletorEstilo}
        disabled={!quill}
        value={String(formatos.header ?? "")}
        onChange={(e) => aplicar("header", Number(e.target.value) || false)}
      >
        <option value="">Texto</option>
        <option value="1">Título 1</option>
        <option value="2">Título 2</option>
        <option value="3">Título 3</option>
      </select>
      {GRUPOS.map((botoes) => (
        <div key={botoes[0].rotulo} className={estilos.grupoBarra}>
          {botoes.map(({ rotulo, formato, valor, icone }) => {
            const ativo = (formatos[formato] ?? "") === valor;
            return (
              <button
                key={rotulo}
                type="button"
                title={rotulo}
                aria-label={rotulo}
                aria-pressed={ativo}
                className={estilos.botaoBarra}
                disabled={!quill}
                // Mantém o cursor e a seleção no editor.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => aplicar(formato, ativo ? false : valor)}
              >
                {icone}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
