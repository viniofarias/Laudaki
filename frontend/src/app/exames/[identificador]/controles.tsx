import { useId, type ReactNode } from "react";
import { completarNumero, lerNumero, somarPasso } from "./formulario";
import estilos from "./laudo.module.css";

// Controles visuais comuns aos campos e aos placeholders.

interface PropsMarcavel {
  tipo: "radio" | "checkbox";
  // Agrupa os botões de um mesmo radio.
  nome?: string;
  rotulo: string;
  marcado: boolean;
  aoMudar: (marcado: boolean) => void;
}

export function Marcavel({ tipo, nome, rotulo, marcado, aoMudar }: PropsMarcavel) {
  const id = useId();
  return (
    <div className={`form-check ${estilos.opcao}`}>
      <input
        id={id}
        type={tipo}
        name={nome}
        className="form-check-input"
        checked={marcado}
        onChange={(e) => aoMudar(e.target.checked)}
      />
      <label htmlFor={id} className="form-check-label">
        {rotulo}
      </label>
    </div>
  );
}

interface PropsLista {
  rotulo: string;
  opcoes: { valor: string; rotulo: string }[];
  valor: string;
  // Texto da opção vazia; sem ele, sempre há uma opção escolhida.
  vazio?: string;
  aoMudar: (valor: string) => void;
}

export function ListaSuspensa({ rotulo, opcoes, valor, vazio, aoMudar }: PropsLista) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={`d-block ${estilos.rotuloCampo}`}>
        {rotulo}
      </label>
      <select
        id={id}
        className={`form-select ${estilos.entrada}`}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
      >
        {vazio ? <option value="">{vazio}</option> : null}
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </div>
  );
}

interface PropsNumero {
  rotulo: string;
  valor: string;
  aoMudar: (valor: string) => void;
}

// Não usa `type="number"`: nele, a vírgula decimal depende do idioma do navegador.
export function CampoNumero({ rotulo, valor, aoMudar }: PropsNumero) {
  const id = useId();
  const mudar = (novo: string | null) => {
    if (novo !== null && novo !== valor) aoMudar(novo);
  };
  return (
    <div>
      <label htmlFor={id} className={`d-block ${estilos.rotuloCampo}`}>
        {rotulo}
      </label>
      <div className="input-group">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={`form-control ${estilos.entrada}`}
          value={valor}
          onChange={(e) => mudar(lerNumero(e.target.value))}
          onBlur={() => mudar(completarNumero(valor))}
          onKeyDown={(e) => {
            if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
            // Sem isto, a seta levaria o cursor ao início ou ao fim do texto.
            e.preventDefault();
            mudar(somarPasso(valor, e.key === "ArrowUp" ? 1 : -1));
          }}
        />
        <button
          type="button"
          aria-label={`Diminuir ${rotulo}`}
          className={`btn ${estilos.passo}`}
          onClick={() => mudar(somarPasso(valor, -1))}
        >
          −
        </button>
        <button
          type="button"
          aria-label={`Aumentar ${rotulo}`}
          className={`btn ${estilos.passo}`}
          onClick={() => mudar(somarPasso(valor, 1))}
        >
          +
        </button>
      </div>
    </div>
  );
}

interface PropsGrupo {
  rotulo: string;
  // Rótulo com o destaque de campo de nível superior.
  titulo?: boolean;
  children: ReactNode;
}

export function GrupoOpcoes({ rotulo, titulo = false, children }: PropsGrupo) {
  return (
    <fieldset className={estilos.grupoOpcoes}>
      <legend className={titulo ? estilos.tituloCampo : estilos.rotuloCampo}>{rotulo}</legend>
      {children}
    </fieldset>
  );
}
