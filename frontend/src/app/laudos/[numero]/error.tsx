"use client";

import { MenuLateral } from "../../exames/MenuLateral";
import { MolduraCabecalho } from "../../exames/MolduraCabecalho";
import { Aviso } from "./Aviso";

// Falha ao montar a tela, como a do carregamento do editor. O erro não é exibido.
export default function ErroLaudo() {
  return (
    <>
      <MolduraCabecalho usuario={<MenuLateral />} />
      <Aviso texto="Não foi possível carregar o laudo.">
        {/* Recarrega por inteiro: o navegador guarda a falha do arquivo que não foi baixado. */}
        <button
          type="button"
          className="btn btn-link d-block p-0 mb-2"
          onClick={() => window.location.reload()}
        >
          Tentar novamente
        </button>
      </Aviso>
    </>
  );
}
