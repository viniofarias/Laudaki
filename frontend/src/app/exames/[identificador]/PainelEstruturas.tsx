"use client";

import { useState } from "react";
import type { Laudo } from "../../../motor/motor";
import type { EntradaMotor, EstruturaAnatomica } from "../../../motor/tipos";
import { CampoAchado } from "./CampoAchado";
import { CampoSelecaoUnica } from "./CampoSelecaoUnica";
import { montarEntrada, montarEntradaAchado } from "./formulario";
import estilos from "./laudo.module.css";

interface Props {
  laudo: Laudo;
  desabilitado: boolean;
  aoAlterar: (entrada: EntradaMotor) => void;
}

export function PainelEstruturas({ laudo, desabilitado, aoAlterar }: Props) {
  const estruturas = laudo.template.estruturas_anatomicas;
  const [identificador, setIdentificador] = useState(estruturas[0]?.identificador);
  const selecionada = estruturas.find((e) => e.identificador === identificador);

  return (
    <div className={estilos.painelParametros}>
      <nav aria-label="Estruturas anatômicas" className={estilos.estruturas}>
        {estruturas.map((estrutura) => (
          <button
            key={estrutura.identificador}
            type="button"
            className={estilos.itemEstrutura}
            aria-current={estrutura.identificador === identificador}
            onClick={() => setIdentificador(estrutura.identificador)}
          >
            {estrutura.nome}
          </button>
        ))}
      </nav>
      <section className={estilos.parametros}>
        {selecionada ? (
          <>
            <h2 className={estilos.tituloParametros}>Parâmetros: {selecionada.nome}</h2>
            <Formulario
              key={selecionada.identificador}
              estrutura={selecionada}
              laudo={laudo}
              desabilitado={desabilitado}
              aoAlterar={aoAlterar}
            />
          </>
        ) : null}
      </section>
    </div>
  );
}

function Formulario({
  estrutura,
  laudo,
  desabilitado,
  aoAlterar,
}: Props & { estrutura: EstruturaAnatomica }) {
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
