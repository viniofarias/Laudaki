import { useId } from "react";
import type { DeclaracaoPlaceholder, ValorPlaceholder } from "../../../motor/tipos";
import { CampoNumero, GrupoOpcoes, ListaSuspensa, Marcavel } from "./controles";
import { alternarCaixa } from "./formulario";
import estilos from "./laudo.module.css";

interface Props {
  declaracao: DeclaracaoPlaceholder;
  valor: ValorPlaceholder | undefined;
  aoAlterar: (valor: ValorPlaceholder) => void;
}

export function CampoPlaceholder({ declaracao, valor, aoAlterar }: Props) {
  const id = useId();
  const texto = typeof valor === "string" ? valor : "";

  switch (declaracao.controle) {
    case "numero":
      return <CampoNumero rotulo={declaracao.nome} valor={texto} aoMudar={aoAlterar} />;
    case "texto":
      return (
        <div>
          <label htmlFor={id} className={`d-block ${estilos.rotuloCampo}`}>
            {declaracao.nome}
          </label>
          <input
            id={id}
            type="text"
            autoComplete="off"
            className={`form-control ${estilos.entrada}`}
            value={texto}
            onChange={(e) => aoAlterar(e.target.value)}
          />
        </div>
      );
    case "dropdown":
      return (
        <ListaSuspensa
          rotulo={declaracao.nome}
          vazio="Selecione"
          opcoes={declaracao.opcoes.map((opcao) => ({ valor: opcao, rotulo: opcao }))}
          valor={texto}
          aoMudar={aoAlterar}
        />
      );
    case "radio":
      return (
        <GrupoOpcoes rotulo={declaracao.nome}>
          {declaracao.opcoes.map((opcao) => (
            <Marcavel
              key={opcao}
              tipo="radio"
              nome={id}
              rotulo={opcao}
              marcado={opcao === texto}
              aoMudar={() => aoAlterar(opcao)}
            />
          ))}
        </GrupoOpcoes>
      );
    case "caixas": {
      const marcadas = Array.isArray(valor) ? valor : [];
      return (
        <GrupoOpcoes rotulo={declaracao.nome}>
          {declaracao.opcoes.map((opcao) => (
            <Marcavel
              key={opcao}
              tipo="checkbox"
              rotulo={opcao}
              marcado={marcadas.includes(opcao)}
              aoMudar={() => aoAlterar(alternarCaixa(declaracao.opcoes, marcadas, opcao))}
            />
          ))}
        </GrupoOpcoes>
      );
    }
  }
}
