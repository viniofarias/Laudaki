"use client";

import Link from "next/link";
import { useId, type ReactNode } from "react";
import { abrirModal } from "../abrirModal";
import type { Pendencia } from "./conteudo";
import {
  formatarData,
  MENSAGENS_DE_ERRO,
  MENSAGENS_DE_ERRO_NA_EXPORTACAO,
  type ErroSalvamento,
  type Informacoes,
} from "./salvamento";
import estilos from "./laudo.module.css";

export type Acao = "salvar" | "exportar";

export type EtapaSalvamento =
  | { tipo: "confirmar" | "enviando"; acao: Acao }
  // Impedem a exportação.
  | { tipo: "pendencias"; pendencias: Pendencia[] }
  | { tipo: "sucesso"; numero: number; quando: string }
  | { tipo: "exportado"; numero: number; baixado: boolean }
  // `salvoAgora`: o laudo novo foi criado, e só a exportação falhou.
  | { tipo: "erro"; acao: Acao; erro: ErroSalvamento; salvoAgora?: boolean };

interface Props {
  etapa: EtapaSalvamento;
  // Laudo já salvo nesta tela, que será atualizado; `null` cria um novo.
  numero: number | null;
  informacoes: Informacoes;
  aoConfirmar: Record<Acao, () => void>;
  aoFechar: () => void;
}

// Os botões somem durante o envio; o foco vai para o título, que também é lido em voz alta.
// Fora do componente para ter identidade estável: roda só ao montar.
export function focar(titulo: HTMLElement | null) {
  titulo?.focus();
}

export function ModalSalvamento({ etapa, numero, informacoes, aoConfirmar, aoFechar }: Props) {
  const idTitulo = useId();
  // Durante o envio e depois da exportação, não há como voltar ao editor.
  const presa = etapa.tipo === "enviando" || etapa.tipo === "exportado";

  return (
    <dialog
      ref={abrirModal}
      aria-labelledby={idTitulo}
      className={estilos.modal}
      onCancel={(e) => {
        e.preventDefault();
        if (!presa) aoFechar();
      }}
      // O navegador pode ignorar o preventDefault de `cancel` e fechar mesmo assim.
      onClose={(e) => {
        if (e.currentTarget.open) return;
        if (presa) e.currentTarget.showModal();
        else aoFechar();
      }}
    >
      {etapa.tipo === "confirmar" ? (
        <>
          <Titulo id={idTitulo}>
            {tituloDaConfirmacao(etapa.acao, numero)}
          </Titulo>
          <dl className={estilos.dadosModal}>
            <dt>Paciente</dt>
            <dd>{informacoes.nomePaciente.trim()}</dd>
            <dt>Nascimento</dt>
            <dd>{formatarData(informacoes.dataNascimento)}</dd>
            <dt>Exame</dt>
            <dd>{formatarData(informacoes.dataExame)}</dd>
          </dl>
          {etapa.acao === "exportar" ? (
            <p>
              <strong>Depois de exportado, o laudo não poderá mais ser editado</strong>, só
              visualizado em PDF. Confira o texto antes de continuar.
            </p>
          ) : null}
          {numero === null ? null : <p>A versão salva anteriormente será substituída.</p>}
          <div className={estilos.acoesModal}>
            <button type="button" className={`btn ${estilos.botaoCancelar}`} onClick={aoFechar}>
              Cancelar
            </button>
            <button type="button" className={`btn ${estilos.botaoConfirmar}`} onClick={aoConfirmar[etapa.acao]}>
              {etapa.acao === "exportar" ? "Exportar" : numero === null ? "Salvar" : "Atualizar"}
            </button>
          </div>
        </>
      ) : null}
      {etapa.tipo === "enviando" ? (
        <h2 id={idTitulo} ref={focar} tabIndex={-1} className={estilos.tituloModal}>
          {etapa.acao === "exportar" ? "Exportando..." : "Salvando..."}
        </h2>
      ) : null}
      {etapa.tipo === "pendencias" ? (
        <div data-resultado="erro">
          <Titulo id={idTitulo}>Há marcações não preenchidas</Titulo>
          <p>Preencha ou apague estas marcações do texto para exportar o laudo:</p>
          <ul className={estilos.pendencias}>
            {etapa.pendencias.map(({ local, marcacoes }) => (
              <li key={local}>
                <strong>{local}:</strong> {marcacoes.join(", ")}
              </li>
            ))}
          </ul>
          <BotaoFechar aoFechar={aoFechar} />
        </div>
      ) : null}
      {etapa.tipo === "exportado" ? (
        <div data-resultado="sucesso">
          <Titulo id={idTitulo}>Laudo exportado</Titulo>
          <p role="alert">
            Laudo nº {etapa.numero} salvo e exportado.{" "}
            {etapa.baixado
              ? "O PDF foi baixado."
              : "O PDF não pôde ser baixado agora. Para abri-lo, use “Visualizar” na lista de laudos."}
          </p>
          <div className={estilos.acoesModal}>
            <Link href="/laudos" autoFocus className={`btn ${estilos.botaoConfirmar}`}>
              Ir para os laudos
            </Link>
          </div>
        </div>
      ) : null}
      {etapa.tipo === "sucesso" ? (
        <Resultado id={idTitulo} tipo="sucesso" titulo="Laudo salvo" aoFechar={aoFechar}>
          Laudo nº {etapa.numero} salvo em {etapa.quando}.
        </Resultado>
      ) : null}
      {etapa.tipo === "erro" ? (
        <Resultado
          id={idTitulo}
          tipo="erro"
          titulo={tituloDoErro(etapa)}
          aoFechar={aoFechar}
        >
          {etapa.salvoAgora ? "O laudo foi salvo e continua editável, mas não foi exportado. " : null}
          {(etapa.acao === "exportar" ? MENSAGENS_DE_ERRO_NA_EXPORTACAO : MENSAGENS_DE_ERRO)[etapa.erro]}
        </Resultado>
      ) : null}
    </dialog>
  );
}

function tituloDaConfirmacao(acao: Acao, numero: number | null): string {
  if (acao === "exportar") {
    return numero === null ? "Salvar e exportar este laudo?" : `Exportar o laudo nº ${numero}?`;
  }
  return numero === null ? "Salvar este laudo?" : `Atualizar o laudo nº ${numero}?`;
}

function tituloDoErro({ acao, erro }: { acao: Acao; erro: ErroSalvamento }): string {
  if (erro === "exportado") return "Laudo já exportado";
  return acao === "exportar" ? "Laudo não exportado" : "Laudo não salvo";
}

export function Titulo({ id, children }: { id: string; children: ReactNode }) {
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

export function Resultado({ id, tipo, titulo, aoFechar, children }: PropsResultado) {
  return (
    <div data-resultado={tipo}>
      <Titulo id={id}>{titulo}</Titulo>
      <p role="alert">{children}</p>
      <BotaoFechar aoFechar={aoFechar} />
    </div>
  );
}

function BotaoFechar({ aoFechar }: { aoFechar: () => void }) {
  return (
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
  );
}
