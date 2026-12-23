import type { CampoAchado as Campo, Placeholders } from "../../../motor/tipos";
import { CampoPlaceholder } from "./CampoPlaceholder";
import { GrupoOpcoes } from "./controles";
import { alterarItem } from "./formulario";
import estilos from "./laudo.module.css";

interface Props {
  campo: Campo;
  itens: readonly Placeholders[];
  aoAlterar: (itens: readonly Placeholders[]) => void;
}

export function CampoAchado({ campo, itens, aoAlterar }: Props) {
  return (
    <GrupoOpcoes rotulo={campo.nome} titulo>
      {/* A lista tem um div só dela: inserir um item direto no fieldset, ou antes dos botões,
          faz o navegador recalcular o bloco inteiro e passa dos 100 ms com vários itens. */}
      <div className={estilos.itens}>
        {itens.map((item, indice) => (
          // Os itens só entram e saem pelo fim da lista, então o índice identifica cada um.
          <div key={indice} className={estilos.item}>
            <GrupoOpcoes rotulo={`Item ${indice + 1}`}>
              <div className={estilos.camposDoItem}>
                {campo.placeholders?.map((declaracao) => (
                  <CampoPlaceholder
                    key={declaracao.identificador}
                    declaracao={declaracao}
                    valor={item[declaracao.identificador]}
                    aoAlterar={(valor) =>
                      aoAlterar(alterarItem(itens, indice, declaracao.identificador, valor))
                    }
                  />
                ))}
              </div>
            </GrupoOpcoes>
          </div>
        ))}
      </div>
      <div className="d-flex flex-wrap gap-2">
        <button
          type="button"
          className={`btn ${estilos.botaoItem} ${estilos.adicionarItem}`}
          onClick={() => aoAlterar([...itens, {}])}
        >
          Adicionar item
        </button>
        <button
          type="button"
          className={`btn ${estilos.botaoItem} ${estilos.removerItem}`}
          disabled={itens.length === 0}
          onClick={() => aoAlterar(itens.slice(0, -1))}
        >
          Remover item
        </button>
      </div>
    </GrupoOpcoes>
  );
}
