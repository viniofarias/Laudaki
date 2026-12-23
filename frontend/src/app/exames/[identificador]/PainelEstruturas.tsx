"use client";

import { useState } from "react";
import type { EstruturaAnatomica } from "../exames";
import estilos from "./laudo.module.css";

export function PainelEstruturas({ estruturas }: { estruturas: EstruturaAnatomica[] }) {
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
          <h2 className={estilos.tituloParametros}>Parâmetros: {selecionada.nome}</h2>
        ) : null}
      </section>
    </div>
  );
}
