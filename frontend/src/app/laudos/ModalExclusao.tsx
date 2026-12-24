"use client";

import { useId, useState } from "react";
import { abrirModal } from "../exames/abrirModal";
import { NAO_AUTENTICADO } from "../exames/exames";
import { focar, Resultado, Titulo } from "../exames/[identificador]/ModalSalvamento";
import { formatarData } from "../exames/[identificador]/salvamento";
import estilos from "../exames/[identificador]/laudo.module.css";
import { excluirLaudo } from "./acoes";
import type { LaudoListado, ResultadoExclusao } from "./laudos";

interface Props {
  laudo: LaudoListado;
  // O laudo não existe mais: a lista que o mostrava está desatualizada.
  aoSairDaLista: () => void;
  aoFechar: () => void;
}

type Etapa = { tipo: "confirmar" | "excluindo" } | { tipo: "fim"; resultado: ResultadoExclusao };

export function ModalExclusao({ laudo, aoSairDaLista, aoFechar }: Props) {
  const idTitulo = useId();
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "confirmar" });
  const presa = etapa.tipo === "excluindo";

  async function excluir() {
    setEtapa({ tipo: "excluindo" });
    let resultado: ResultadoExclusao;
    try {
      resultado = await excluirLaudo(laudo.numero);
    } catch {
      // O servidor do Next não respondeu.
      resultado = null;
    }
    setEtapa({ tipo: "fim", resultado });
    if (resultado === "excluido" || resultado === "inexistente") aoSairDaLista();
  }

  function fechar() {
    if (etapa.tipo === "fim" && etapa.resultado === NAO_AUTENTICADO) {
      // A página, sem sessão, leva ao login.
      window.location.reload();
      return;
    }
    aoFechar();
  }

  return (
    <dialog
      ref={abrirModal}
      aria-labelledby={idTitulo}
      className={estilos.modal}
      onCancel={(e) => {
        e.preventDefault();
        if (!presa) fechar();
      }}
      // O navegador pode ignorar o preventDefault de `cancel` e fechar mesmo assim.
      onClose={(e) => {
        if (e.currentTarget.open) return;
        if (presa) e.currentTarget.showModal();
        else fechar();
      }}
    >
      {etapa.tipo === "confirmar" ? (
        <>
          <Titulo id={idTitulo}>Excluir o laudo nº {laudo.numero}?</Titulo>
          <dl className={estilos.dadosModal}>
            <dt>Paciente</dt>
            <dd>{laudo.nomePaciente}</dd>
            <dt>Exame</dt>
            <dd>{formatarData(laudo.dataExame)}</dd>
          </dl>
          <p>
            <strong>A exclusão é definitiva e não pode ser desfeita.</strong>
          </p>
          {laudo.exportado ? (
            <p>Este laudo foi exportado. Depois de excluído, o PDF não poderá mais ser aberto.</p>
          ) : null}
          <div className={estilos.acoesModal}>
            <button type="button" className={`btn ${estilos.botaoCancelar}`} onClick={aoFechar}>
              Cancelar
            </button>
            <button type="button" className="btn btn-danger" onClick={excluir}>
              Excluir
            </button>
          </div>
        </>
      ) : null}
      {etapa.tipo === "excluindo" ? (
        <h2 id={idTitulo} ref={focar} tabIndex={-1} className={estilos.tituloModal}>
          Excluindo...
        </h2>
      ) : null}
      {etapa.tipo === "fim" ? (
        etapa.resultado === "excluido" ? (
          <Resultado id={idTitulo} tipo="sucesso" titulo="Laudo excluído" aoFechar={fechar}>
            Laudo nº {laudo.numero} excluído.
          </Resultado>
        ) : (
          <Resultado id={idTitulo} tipo="erro" titulo="Laudo não excluído" aoFechar={fechar}>
            {mensagemDeErro(etapa.resultado)}
          </Resultado>
        )
      ) : null}
    </dialog>
  );
}

function mensagemDeErro(resultado: Exclude<ResultadoExclusao, "excluido">): string {
  if (resultado === NAO_AUTENTICADO) return "Sua sessão expirou. Entre novamente para excluir o laudo.";
  if (resultado === "inexistente") {
    return "Ele não foi encontrado entre os seus laudos. Pode já ter sido excluído em outra aba.";
  }
  return "Não foi possível confirmar a exclusão. Tente novamente em instantes.";
}
