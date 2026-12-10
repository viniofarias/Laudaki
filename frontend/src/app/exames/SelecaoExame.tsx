"use client";

import Image from "next/image";
import { useState } from "react";
import { filtrarExames, type Exame } from "./exames";
import estilos from "./exames.module.css";

export function SelecaoExame({ exames }: { exames: Exame[] }) {
  const [busca, setBusca] = useState("");
  const [identificadorSelecionado, setIdentificadorSelecionado] = useState<string | null>(null);

  const visiveis = filtrarExames(exames, busca);

  return (
    <>
      <div className={`mb-4 mb-md-5 ${estilos.busca}`}>
        <label htmlFor="busca-exame" className="visually-hidden">
          Buscar exame
        </label>
        <Image src="/icons/search.svg" alt="" width={18} height={18} className={estilos.iconeBusca} />
        <input
          id="busca-exame"
          type="search"
          placeholder="Buscar exame..."
          autoComplete="off"
          className={`form-control ${estilos.entradaBusca}`}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      {visiveis.length > 0 ? (
        <ul className="row g-4 row-cols-1 row-cols-md-2 row-cols-lg-3 list-unstyled mb-0">
          {visiveis.map((exame) => {
            const selecionado = exame.identificador === identificadorSelecionado;
            return (
              <li key={exame.identificador} className="col">
                <button
                  type="button"
                  className={`${estilos.cartao} ${selecionado ? estilos.cartaoSelecionado : ""}`}
                  aria-pressed={selecionado}
                  onClick={() => setIdentificadorSelecionado(exame.identificador)}
                >
                  <span className={estilos.nomeExame}>{exame.nome}</span>
                  <span className={estilos.descricaoExame}>{exame.descricao}</span>
                  <ul className={estilos.estruturas}>
                    {exame.estruturas.map((estrutura) => (
                      <li key={estrutura.identificador}>{estrutura.nome}</li>
                    ))}
                  </ul>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={estilos.semResultado}>Nenhum exame encontrado.</p>
      )}
    </>
  );
}
