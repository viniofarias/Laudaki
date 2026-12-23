"use client";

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
  // Estrutura selecionada; ausente só se o template não tiver nenhuma.
  identificador: string | undefined;
  aoSelecionar: (identificador: string) => void;
}

export function PainelEstruturas({
  laudo,
  identificador,
  desabilitado,
  aoSelecionar,
  aoAlterar,
}: Props) {
  const estruturas = laudo.template.estruturas_anatomicas;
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
            onClick={() => aoSelecionar(estrutura.identificador)}
          >
            {estrutura.nome}
          </button>
        ))}
      </nav>
      {/* A chave recria o formulário e devolve a rolagem dele ao topo ao trocar de estrutura. */}
      <section key={identificador} className={estilos.parametros}>
        {selecionada ? (
          <>
            <h2 className={estilos.tituloParametros}>Parâmetros: {selecionada.nome}</h2>
            <Formulario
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
