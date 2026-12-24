"use client";

import { useRouter } from "next/navigation";
import { useId } from "react";
import { abrirModal } from "../abrirModal";
import estilos from "./laudo.module.css";

export type Destino = "/exames" | "/laudos" | "/sair";

interface Props {
  destino: Destino;
  aoFechar: () => void;
}

export function ModalSaida({ destino, aoFechar }: Props) {
  const router = useRouter();
  const id = useId();

  return (
    <dialog
      ref={abrirModal}
      aria-labelledby={`${id}-titulo`}
      aria-describedby={`${id}-aviso`}
      className={estilos.modal}
      onClose={(e) => {
        if (!e.currentTarget.open) aoFechar();
      }}
    >
      <h2 id={`${id}-titulo`} className={estilos.tituloModal}>
        Sair desta tela?
      </h2>
      <p id={`${id}-aviso`}>As alterações não salvas serão perdidas.</p>
      <div className={estilos.acoesModal}>
        <button type="button" className={`btn ${estilos.botaoCancelar}`} onClick={aoFechar}>
          Cancelar
        </button>
        {destino === "/sair" ? (
          // Mesmo formulário do "Sair" da barra: a página recarrega por inteiro.
          <form action="/sair" method="post">
            <button type="submit" className={`btn ${estilos.botaoConfirmar}`}>
              Continuar
            </button>
          </form>
        ) : (
          <button
            type="button"
            className={`btn ${estilos.botaoConfirmar}`}
            onClick={() => {
              aoFechar();
              router.push(destino);
            }}
          >
            Continuar
          </button>
        )}
      </div>
    </dialog>
  );
}
