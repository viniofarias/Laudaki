"use client";

import { useId } from "react";
import {
  TAMANHO_MAXIMO_NOME,
  type ErrosInformacoes,
  type Informacoes,
} from "./salvamento";
import estilos from "./laudo.module.css";

interface Props {
  informacoes: Informacoes;
  erros: ErrosInformacoes;
  desabilitado: boolean;
  aoAlterar: (informacoes: Informacoes) => void;
}

export function FormularioInformacoes({ informacoes, erros, desabilitado, aoAlterar }: Props) {
  const propsDe = (campo: keyof Informacoes) => ({
    valor: informacoes[campo],
    erro: erros[campo],
    aoMudar: (valor: string) => aoAlterar({ ...informacoes, [campo]: valor }),
  });

  return (
    <fieldset disabled={desabilitado} className={estilos.formulario}>
      <legend className="visually-hidden">Informações do laudo</legend>
      <Campo rotulo="Nome do paciente" tipo="text" {...propsDe("nomePaciente")} />
      <Campo rotulo="Data de nascimento" tipo="date" {...propsDe("dataNascimento")} />
      <Campo rotulo="Data do exame" tipo="date" {...propsDe("dataExame")} />
    </fieldset>
  );
}

interface PropsCampo {
  rotulo: string;
  tipo: "text" | "date";
  valor: string;
  erro: string | undefined;
  aoMudar: (valor: string) => void;
}

function Campo({ rotulo, tipo, valor, erro, aoMudar }: PropsCampo) {
  const id = useId();
  const idErro = `${id}-erro`;
  return (
    <div>
      <label htmlFor={id} className={`d-block ${estilos.rotuloCampo}`}>
        {rotulo}
      </label>
      <input
        id={id}
        type={tipo}
        // Dados de paciente não devem ficar nas sugestões do navegador.
        autoComplete="off"
        maxLength={tipo === "text" ? TAMANHO_MAXIMO_NOME : undefined}
        // Sem o limite, o navegador aceita anos com mais de quatro dígitos.
        max={tipo === "date" ? "9999-12-31" : undefined}
        className={`form-control ${estilos.entrada} ${erro ? "is-invalid" : ""}`}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        aria-required="true"
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? idErro : undefined}
      />
      {erro ? (
        <div id={idErro} className="invalid-feedback">
          {erro}
        </div>
      ) : null}
    </div>
  );
}
