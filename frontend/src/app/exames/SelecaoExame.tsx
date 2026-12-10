"use client";

import Image from "next/image";
import { useId, useState, type KeyboardEvent } from "react";
import { dividirEstruturas, filtrarExames, type EstruturaAnatomica, type Exame } from "./exames";
import estilos from "./exames.module.css";

// Fixo para que todos os cards tenham a mesma altura.
const ESTRUTURAS_NO_CARD = 5;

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
          {visiveis.map((exame) => (
            <li key={exame.identificador} className="col">
              <CartaoExame
                exame={exame}
                selecionado={exame.identificador === identificadorSelecionado}
                onSelecionar={setIdentificadorSelecionado}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className={estilos.semResultado}>Nenhum exame encontrado.</p>
      )}
    </>
  );
}

function CartaoExame({
  exame,
  selecionado,
  onSelecionar,
}: {
  exame: Exame;
  selecionado: boolean;
  onSelecionar: (identificador: string) => void;
}) {
  const { visiveis, ocultas } = dividirEstruturas(exame.estruturas, ESTRUTURAS_NO_CARD);

  // O botão de seleção cobre o card inteiro (via ::after); o "ver mais" fica acima dele,
  // pois um botão não pode conter outro.
  return (
    <div className={`${estilos.cartao} ${selecionado ? estilos.cartaoSelecionado : ""}`}>
      <button
        type="button"
        className={estilos.botaoSelecao}
        aria-pressed={selecionado}
        onClick={() => onSelecionar(exame.identificador)}
      >
        {exame.nome}
      </button>
      <p className={estilos.descricaoExame} title={exame.descricao}>
        {exame.descricao}
      </p>
      <ul className={estilos.estruturas}>
        {visiveis.map((estrutura) => (
          <li key={estrutura.identificador}>{estrutura.nome}</li>
        ))}
      </ul>
      <div className={estilos.rodapeCartao}>
        {ocultas.length > 0 ? <VerMais ocultas={ocultas} /> : null}
      </div>
    </div>
  );
}

function VerMais({ ocultas }: { ocultas: EstruturaAnatomica[] }) {
  // Hover e foco por teclado são tratados no CSS; o estado cobre clique e toque.
  const [aberto, setAberto] = useState(false);
  const idBalao = useId();

  function fecharComEsc(evento: KeyboardEvent<HTMLButtonElement>) {
    if (evento.key === "Escape") setAberto(false);
  }

  return (
    <div className={estilos.verMais} data-aberto={aberto}>
      <button
        type="button"
        className={estilos.botaoVerMais}
        aria-expanded={aberto}
        aria-controls={idBalao}
        onClick={() => setAberto((atual) => !atual)}
        onBlur={() => setAberto(false)}
        onKeyDown={fecharComEsc}
      >
        +{ocultas.length} ver mais
      </button>
      <ul id={idBalao} role="tooltip" className={estilos.balao}>
        {ocultas.map((estrutura) => (
          <li key={estrutura.identificador}>{estrutura.nome}</li>
        ))}
      </ul>
    </div>
  );
}
