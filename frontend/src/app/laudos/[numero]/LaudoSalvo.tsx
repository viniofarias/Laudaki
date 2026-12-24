"use client";

import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { AreaDeTrabalho } from "../../exames/[identificador]/AreaDeTrabalho";
import { NAO_AUTENTICADO } from "../../exames/exames";
import { caminhoPdf } from "../pdf";
import { abrirLaudo, type ResultadoAbertura } from "./acoes";
import { Aviso, Carregando } from "./Aviso";

interface Props {
  numero: number;
  // Montados no servidor, que é quem lê a sessão. O cabeçalho vale enquanto não há laudo na tela.
  cabecalho: ReactNode;
  usuario: ReactNode;
}

export function LaudoSalvo({ numero, cabecalho, usuario }: Props) {
  const [resultado, setResultado] = useState<ResultadoAbertura | "carregando">("carregando");

  // O Next mantém a tela oculta depois de navegar. Descartar o laudo impede que, na volta, um
  // estado antigo apareça e sobrescreva um salvamento mais recente.
  useLayoutEffect(() => () => setResultado("carregando"), []);

  // A busca é feita daqui, e não na página, porque o Next também guarda o que veio do servidor.
  // O efeito roda de novo a cada vez que a tela volta a ser exibida.
  useEffect(() => {
    let atual = true;
    abrirLaudo(numero)
      // O servidor do Next não respondeu.
      .catch(() => null)
      .then((novo) => {
        if (!atual) return;
        // A página, sem sessão, leva ao login. Recarregar por inteiro limpa a memória do Next.
        if (novo === NAO_AUTENTICADO) window.location.reload();
        else setResultado(novo);
      });
    return () => {
      atual = false;
    };
  }, [numero]);

  const carregando = (
    <>
      {cabecalho}
      <Carregando />
    </>
  );

  if (resultado === "carregando" || resultado === NAO_AUTENTICADO) return carregando;
  if (resultado === null || resultado === "inexistente") {
    return (
      <>
        {cabecalho}
        <Aviso
          texto={
            resultado === null
              ? "Não foi possível carregar o laudo. Tente novamente em instantes."
              : "Laudo não encontrado."
          }
        />
      </>
    );
  }
  if (resultado === "exportado") {
    return (
      <>
        {cabecalho}
        <Aviso texto="Este laudo foi exportado e não pode mais ser alterado.">
          <p>
            <a href={caminhoPdf(numero)} target="_blank" rel="noopener">
              Visualizar PDF
            </a>
          </p>
        </Aviso>
      </>
    );
  }
  return (
    <AreaDeTrabalho
      template={resultado.exame.template}
      versaoTemplate={resultado.exame.versao}
      usuario={usuario}
      aberto={resultado.laudo}
      carregando={carregando}
    />
  );
}
