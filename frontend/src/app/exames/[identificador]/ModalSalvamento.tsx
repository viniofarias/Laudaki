"use client";

import { useId, type ReactNode } from "react";
import { MENSAGENS_DE_ERRO, type ErroSalvamento, type Informacoes } from "./salvamento";
import estilos from "./laudo.module.css";

export type EtapaSalvamento =
  | { tipo: "confirmar" | "enviando" }
  | { tipo: "sucesso"; numero: number; quando: string }
  | { tipo: "erro"; erro: ErroSalvamento };

interface Props {
  etapa: EtapaSalvamento;
  // Laudo já salvo nesta tela, que será atualizado; `null` cria um novo.
  numero: number | null;
  informacoes: Informacoes;
  aoConfirmar: () => void;
  aoFechar: () => void;
}

// Fora do componente para ter identidade estável: rodam só ao montar e ao desmontar.
function abrirModal(modal: HTMLDialogElement) {
  modal.showModal();
  // Fechar antes de sair da página devolve o foco ao botão que abriu a modal.
  return () => modal.close();
}

// Os botões somem durante o envio; o foco vai para o título, que também é lido em voz alta.
function focar(titulo: HTMLElement | null) {
  titulo?.focus();
}

export function ModalSalvamento({ etapa, numero, informacoes, aoConfirmar, aoFechar }: Props) {
  const idTitulo = useId();
  const enviando = etapa.tipo === "enviando";

  return (
    <dialog
      ref={abrirModal}
      aria-labelledby={idTitulo}
      className={estilos.modal}
      onCancel={(e) => {
        e.preventDefault();
        if (!enviando) aoFechar();
      }}
      // O navegador pode ignorar o preventDefault de `cancel` e fechar mesmo assim.
      onClose={(e) => {
        if (e.currentTarget.open) return;
        if (enviando) e.currentTarget.showModal();
        else aoFechar();
      }}
    >
      {etapa.tipo === "confirmar" ? (
        <>
          <Titulo id={idTitulo}>
            {numero === null ? "Salvar este laudo?" : `Atualizar o laudo nº ${numero}?`}
          </Titulo>
          <dl className={estilos.dadosModal}>
            <dt>Paciente</dt>
            <dd>{informacoes.nomePaciente.trim()}</dd>
            <dt>Nascimento</dt>
            <dd>{formatarData(informacoes.dataNascimento)}</dd>
            <dt>Exame</dt>
            <dd>{formatarData(informacoes.dataExame)}</dd>
          </dl>
          {numero === null ? null : <p>A versão salva anteriormente será substituída.</p>}
          <div className={estilos.acoesModal}>
            <button type="button" className={`btn ${estilos.botaoCancelar}`} onClick={aoFechar}>
              Cancelar
            </button>
            <button type="button" className={`btn ${estilos.botaoConfirmar}`} onClick={aoConfirmar}>
              {numero === null ? "Salvar" : "Atualizar"}
            </button>
          </div>
        </>
      ) : null}
      {enviando ? (
        <h2 id={idTitulo} ref={focar} tabIndex={-1} className={estilos.tituloModal}>
          Salvando...
        </h2>
      ) : null}
      {etapa.tipo === "sucesso" ? (
        <Resultado id={idTitulo} tipo="sucesso" titulo="Laudo salvo" aoFechar={aoFechar}>
          Laudo nº {etapa.numero} salvo em {etapa.quando}.
        </Resultado>
      ) : null}
      {etapa.tipo === "erro" ? (
        <Resultado id={idTitulo} tipo="erro" titulo="Laudo não salvo" aoFechar={aoFechar}>
          {MENSAGENS_DE_ERRO[etapa.erro]}
        </Resultado>
      ) : null}
    </dialog>
  );
}

// AAAA-MM-DD para DD/MM/AAAA, sem passar por Date, que aplicaria o fuso.
function formatarData(data: string): string {
  return data.split("-").reverse().join("/");
}

function Titulo({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className={estilos.tituloModal}>
      {children}
    </h2>
  );
}

interface PropsResultado {
  id: string;
  tipo: "sucesso" | "erro";
  titulo: string;
  aoFechar: () => void;
  children: ReactNode;
}

function Resultado({ id, tipo, titulo, aoFechar, children }: PropsResultado) {
  return (
    <div data-resultado={tipo}>
      <Titulo id={id}>{titulo}</Titulo>
      <p role="alert">{children}</p>
      <div className={estilos.acoesModal}>
        <button
          type="button"
          autoFocus
          className={`btn ${estilos.botaoConfirmar}`}
          onClick={aoFechar}
        >
          Fechar
        </button>
      </div>
    </div>
  );
}
