"use client";

import type { ReactNode } from "react";
import type { Laudo } from "../../../motor/motor";
import type { EntradaMotor, EstruturaAnatomica } from "../../../motor/tipos";
import { CampoAchado } from "./CampoAchado";
import { CampoSelecaoUnica } from "./CampoSelecaoUnica";
import { montarEntrada, montarEntradaAchado } from "./formulario";
import estilos from "./laudo.module.css";

interface PropsFormulario {
  estrutura: EstruturaAnatomica;
  laudo: Laudo;
  desabilitado: boolean;
  aoAlterar: (entrada: EntradaMotor) => void;
}

interface Props extends Omit<PropsFormulario, "estrutura"> {
  // Estrutura selecionada; `null` é o item "Informações".
  identificador: string | null;
  // O formulário não pôde ser restaurado: uma explicação ocupa o lugar dos campos.
  desatualizado: boolean;
  informacoes: ReactNode;
  aoSelecionar: (identificador: string | null) => void;
}

export function PainelEstruturas({
  laudo,
  identificador,
  desabilitado,
  desatualizado,
  informacoes,
  aoSelecionar,
  aoAlterar,
}: Props) {
  const estruturas = laudo.template.estruturas_anatomicas;
  const selecionada = estruturas.find((e) => e.identificador === identificador);

  return (
    <div className={estilos.painelParametros}>
      <nav aria-label="Seções do laudo" className={estilos.estruturas}>
        <button
          type="button"
          className={estilos.itemEstrutura}
          aria-current={identificador === null}
          onClick={() => aoSelecionar(null)}
        >
          Informações
        </button>
        {estruturas.map((estrutura) => (
          <button
            key={estrutura.identificador}
            type="button"
            className={estilos.itemEstrutura}
            aria-current={estrutura.identificador === identificador}
            onClick={() => aoSelecionar(estrutura.identificador)}
          >
            {estrutura.nome}
          </button>
        ))}
      </nav>
      {/* A chave recria o formulário e devolve a rolagem dele ao topo ao trocar de estrutura. */}
      <section key={identificador} className={estilos.parametros}>
        {identificador === null ? (
          <>
            <h2 className={estilos.tituloParametros}>Informações</h2>
            {informacoes}
          </>
        ) : null}
        {selecionada ? (
          <>
            <h2 className={estilos.tituloParametros}>Parâmetros: {selecionada.nome}</h2>
            {desatualizado ? (
              <p className={estilos.semParametros}>
                O formulário não pode ser restaurado neste laudo, pois a versão do template em que
                foi construído está desatualizada. O texto e as “Informações” continuam editáveis.
              </p>
            ) : (
              <Formulario
                estrutura={selecionada}
                laudo={laudo}
                desabilitado={desabilitado}
                aoAlterar={aoAlterar}
              />
            )}
          </>
        ) : null}
      </section>
    </div>
  );
}

function Formulario({ estrutura, laudo, desabilitado, aoAlterar }: PropsFormulario) {
  if (estrutura.campos.length === 0) {
    return <p className={estilos.semParametros}>Esta estrutura não possui parâmetros.</p>;
  }

  // O motor guarda a escolha vigente de cada campo, então ela permanece ao trocar de estrutura.
  const preenchimento = laudo.preenchimento[estrutura.identificador];
  return (
    <fieldset disabled={desabilitado} className={estilos.formulario}>
      <legend className="visually-hidden">Parâmetros: {estrutura.nome}</legend>
      {estrutura.campos.map((campo) => {
        const { opcoes, placeholders } = preenchimento[campo.identificador];
        if (campo.tipo_campo === "achado") {
          return (
            <CampoAchado
              key={campo.identificador}
              campo={campo}
              itens={placeholders}
              aoAlterar={(itens) =>
                aoAlterar(
                  montarEntradaAchado(
                    laudo.template.identificador,
                    estrutura.identificador,
                    campo,
                    itens,
                  ),
                )
              }
            />
          );
        }
        if (!opcoes) return null;
        return (
          <CampoSelecaoUnica
            key={campo.identificador}
            campo={campo}
            escolha={opcoes}
            valores={placeholders[0] ?? {}}
            aoAlterar={(alteracao) =>
              aoAlterar(
                montarEntrada(
                  laudo.template.identificador,
                  estrutura.identificador,
                  campo,
                  alteracao,
                ),
              )
            }
          />
        );
      })}
    </fieldset>
  );
}
