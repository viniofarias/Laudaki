import { useId } from "react";
import type {
  CampoSelecaoUnica as Campo,
  EscolhaOpcao,
  Placeholders,
} from "../../../motor/tipos";
import { CampoPlaceholder } from "./CampoPlaceholder";
import { GrupoOpcoes, ListaSuspensa, Marcavel } from "./controles";
import {
  descartarPlaceholders,
  escolherOpcao,
  trocarFilho,
  type AlteracaoCampo,
} from "./formulario";
import estilos from "./laudo.module.css";

interface Props {
  campo: Campo;
  escolha: EscolhaOpcao;
  // Placeholders do campo de nível superior: os campos filhos compartilham o mesmo objeto.
  valores: Placeholders;
  filho?: boolean;
  aoAlterar: (alteracao: AlteracaoCampo) => void;
}

export function CampoSelecaoUnica({ campo, escolha, valores, filho = false, aoAlterar }: Props) {
  const opcao = campo.opcoes.find((o) => o.identificador === escolha.identificador);
  const placeholders = opcao && "constatacoes" in opcao ? (opcao.placeholders ?? []) : [];
  const filhos = opcao && "campos_filhos" in opcao ? opcao.campos_filhos : [];

  const escolher = (identificador: string) =>
    aoAlterar({
      opcoes: escolherOpcao(campo, identificador),
      valores: descartarPlaceholders(campo, escolha, valores),
    });

  return (
    <div className={estilos.campo}>
      <Controle campo={campo} escolhida={escolha.identificador} filho={filho} aoEscolher={escolher} />
      {placeholders.length > 0 || filhos.length > 0 ? (
        <div className={estilos.detalhes}>
          {placeholders.map((declaracao) => (
            <CampoPlaceholder
              key={declaracao.identificador}
              declaracao={declaracao}
              valor={valores[declaracao.identificador]}
              aoAlterar={(valor) =>
                aoAlterar({
                  opcoes: escolha,
                  valores: { ...valores, [declaracao.identificador]: valor },
                })
              }
            />
          ))}
          {filhos.map((campoFilho) => {
            const escolhaDoFilho = escolha.campos_filhos?.find(
              (f) => f.identificador === campoFilho.identificador,
            );
            if (!escolhaDoFilho) return null;
            return (
              <CampoSelecaoUnica
                key={campoFilho.identificador}
                campo={campoFilho}
                escolha={escolhaDoFilho.opcoes}
                valores={valores}
                filho
                aoAlterar={(alteracao) =>
                  aoAlterar({
                    opcoes: trocarFilho(escolha, campoFilho.identificador, alteracao.opcoes),
                    valores: alteracao.valores,
                  })
                }
              />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

interface PropsControle {
  campo: Campo;
  escolhida: string;
  filho: boolean;
  aoEscolher: (identificador: string) => void;
}

function Controle({ campo, escolhida, filho, aoEscolher }: PropsControle) {
  const nome = useId();
  const opcoes = campo.opcoes.map(({ identificador, nome: rotulo = identificador }) => ({
    valor: identificador,
    rotulo,
  }));

  switch (campo.controle) {
    case "checkbox":
      return (
        <Marcavel
          tipo="checkbox"
          rotulo={campo.nome}
          marcado={escolhida === "true"}
          aoMudar={(marcado) => aoEscolher(String(marcado))}
        />
      );
    case "dropdown":
      return (
        <ListaSuspensa
          rotulo={campo.nome}
          opcoes={opcoes}
          valor={escolhida}
          aoMudar={aoEscolher}
        />
      );
    case "radio":
      return (
        <GrupoOpcoes rotulo={campo.nome} titulo={!filho}>
          {opcoes.map(({ valor, rotulo }) => (
            <Marcavel
              key={valor}
              tipo="radio"
              nome={nome}
              rotulo={rotulo}
              marcado={valor === escolhida}
              aoMudar={() => aoEscolher(valor)}
            />
          ))}
        </GrupoOpcoes>
      );
  }
}
