"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import {
  formatarData,
  formatarDataHora,
  TAMANHO_MAXIMO_NOME,
} from "../exames/[identificador]/salvamento";
import { NAO_AUTENTICADO } from "../exames/exames";
import estilosExames from "../exames/exames.module.css";
import { buscarLaudos } from "./acoes";
import {
  SEM_FILTROS,
  type Filtros,
  type LaudoListado,
  type PaginaLaudos,
  type ResultadoConsulta,
} from "./laudos";
import { ModalExclusao } from "./ModalExclusao";
import { caminhoPdf } from "./pdf";
import estilos from "./laudos.module.css";

interface Props {
  // Primeira página sem filtros, buscada no servidor; `null` indica falha.
  inicial: PaginaLaudos | null;
}

export function ListaLaudos(props: Props) {
  const router = useRouter();
  const [visita, setVisita] = useState(0);
  const jaExibida = useRef(false);

  // O Next mantém a tela oculta depois de navegar. Recriar a lista descarta os filtros e o resultado.
  useLayoutEffect(() => () => setVisita((atual) => atual + 1), []);

  // Pelo "voltar" do navegador, o Next reexibe os dados antigos, sem o que foi salvo nesse intervalo.
  useEffect(() => {
    if (jaExibida.current) router.refresh();
    jaExibida.current = true;
  }, [router]);

  return <Lista key={visita} {...props} />;
}

function Lista({ inicial }: Props) {
  const [filtros, setFiltros] = useState(SEM_FILTROS);
  // `null` enquanto vale a página inicial. Guarda os filtros aplicados: os dos campos podem ter
  // sido alterados sem buscar.
  const [consulta, setConsulta] = useState<{
    aplicados: Filtros;
    pagina: number;
    resultado: PaginaLaudos | null;
  } | null>(null);
  // `null` é a modal de exclusão fechada.
  const [aExcluir, setAExcluir] = useState<LaudoListado | null>(null);
  const [carregando, iniciar] = useTransition();
  const { aplicados, pagina, resultado } = consulta ?? {
    aplicados: SEM_FILTROS,
    pagina: 1,
    resultado: inicial,
  };

  function buscar(novos: Filtros, novaPagina: number) {
    iniciar(async () => {
      let novo: ResultadoConsulta;
      let paginaExibida = novaPagina;
      try {
        novo = await buscarLaudos(novos, novaPagina);
        // A página deixou de existir depois de uma exclusão: mostra a última que restou.
        if (novo !== null && novo !== NAO_AUTENTICADO && novo.total > 0 && novo.totalPaginas < novaPagina) {
          paginaExibida = novo.totalPaginas;
          novo = await buscarLaudos(novos, paginaExibida);
        }
      } catch {
        // O servidor do Next não respondeu.
        novo = null;
      }
      if (novo === NAO_AUTENTICADO) {
        // A página, sem sessão, leva ao login. Recarregar por inteiro tira os laudos da memória do Next.
        window.location.reload();
        return;
      }
      setConsulta({ aplicados: novos, pagina: paginaExibida, resultado: novo });
    });
  }

  function limpar() {
    setFiltros(SEM_FILTROS);
    buscar(SEM_FILTROS, 1);
  }

  const propsDe = (campo: keyof Filtros) => ({
    valor: filtros[campo],
    aoMudar: (valor: string) => setFiltros((atuais) => ({ ...atuais, [campo]: valor })),
  });

  return (
    <>
      <form
        role="search"
        aria-label="Buscar laudos"
        className={`row g-3 align-items-end mb-4 ${estilos.busca}`}
        onSubmit={(e) => {
          e.preventDefault();
          if (!carregando) buscar(filtros, 1);
        }}
      >
        <Campo rotulo="Número" tipo="numero" largura="col-sm-4 col-lg-2" {...propsDe("numero")} />
        <Campo
          rotulo="Nome do paciente"
          tipo="nome"
          largura="col-sm-8 col-lg-4"
          {...propsDe("nomePaciente")}
        />
        <Campo
          rotulo="Data de nascimento"
          tipo="data"
          largura="col-sm-6 col-lg-3"
          {...propsDe("dataNascimento")}
        />
        <Campo
          rotulo="Data do exame"
          tipo="data"
          largura="col-sm-6 col-lg-3"
          {...propsDe("dataExame")}
        />
        <div className="col-12 d-flex justify-content-end gap-2">
          <button
            type="button"
            className={`btn ${estilos.botaoSecundario}`}
            disabled={carregando}
            onClick={limpar}
          >
            Limpar
          </button>
          <button type="submit" className={`btn ${estilos.botaoBuscar}`} disabled={carregando}>
            Buscar
          </button>
        </div>
      </form>

      <p role="status" className={estilos.situacao}>
        {carregando ? "Carregando laudos..." : resumo(resultado, aplicados)}
      </p>
      {resultado === null && !carregando ? (
        <p role="alert" className={estilosExames.semResultado}>
          Não foi possível carregar os laudos. Tente novamente em instantes.
        </p>
      ) : null}
      {resultado !== null && resultado.total > 0 ? (
        <div aria-busy={carregando} className={estilos.resultado}>
          <Tabela laudos={resultado.laudos} carregando={carregando} aoExcluir={setAExcluir} />
          <nav aria-label="Páginas de laudos" className={estilos.paginacao}>
            <button
              type="button"
              className={`btn ${estilos.botaoSecundario}`}
              disabled={carregando || pagina <= 1}
              onClick={() => buscar(aplicados, pagina - 1)}
            >
              Anterior
            </button>
            <span>
              Página {pagina} de {resultado.totalPaginas}
            </span>
            <button
              type="button"
              className={`btn ${estilos.botaoSecundario}`}
              disabled={carregando || pagina >= resultado.totalPaginas}
              onClick={() => buscar(aplicados, pagina + 1)}
            >
              Próxima
            </button>
          </nav>
        </div>
      ) : null}
      {aExcluir ? (
        <ModalExclusao
          laudo={aExcluir}
          aoSairDaLista={() => buscar(aplicados, pagina)}
          aoFechar={() => setAExcluir(null)}
        />
      ) : null}
    </>
  );
}

function resumo(resultado: PaginaLaudos | null, aplicados: Filtros): string {
  if (resultado === null) return "";
  if (resultado.total > 0) return resultado.total === 1 ? "1 laudo" : `${resultado.total} laudos`;
  return Object.values(aplicados).some((valor) => valor.trim() !== "")
    ? "Nenhum laudo encontrado para a busca."
    : "Você ainda não tem laudos salvos.";
}

// Atributos de cada tipo de campo; a validação antes do envio é a do próprio navegador.
const ATRIBUTOS = {
  // Até 15 dígitos, o número cabe sem perda no JavaScript.
  numero: {
    type: "text",
    inputMode: "numeric",
    pattern: "0*[1-9][0-9]*",
    maxLength: 15,
    title: "Somente números, a partir de 1",
  },
  nome: { type: "text", maxLength: TAMANHO_MAXIMO_NOME },
  // Sem o limite, o navegador aceita anos com mais de quatro dígitos.
  data: { type: "date", max: "9999-12-31" },
} as const;

interface PropsCampo {
  rotulo: string;
  tipo: keyof typeof ATRIBUTOS;
  largura: string;
  valor: string;
  aoMudar: (valor: string) => void;
}

function Campo({ rotulo, tipo, largura, valor, aoMudar }: PropsCampo) {
  const id = useId();
  return (
    <div className={`col-12 ${largura}`}>
      <label htmlFor={id} className={estilos.rotulo}>
        {rotulo}
      </label>
      <input
        id={id}
        {...ATRIBUTOS[tipo]}
        // Dados de paciente não devem ficar nas sugestões do navegador.
        autoComplete="off"
        className={`form-control ${estilos.entrada}`}
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
      />
    </div>
  );
}

interface PropsTabela {
  laudos: LaudoListado[];
  carregando: boolean;
  aoExcluir: (laudo: LaudoListado) => void;
}

function Tabela({ laudos, carregando, aoExcluir }: PropsTabela) {
  return (
    // Focável para rolar pelo teclado em telas estreitas.
    <div
      role="region"
      aria-label="Lista de laudos"
      tabIndex={0}
      className={`table-responsive ${estilos.moldura}`}
    >
      <table className={`table mb-0 ${estilos.tabela}`}>
        <thead>
          <tr>
            <th scope="col">Número</th>
            <th scope="col">Paciente</th>
            <th scope="col">Data de nascimento</th>
            <th scope="col">Data do exame</th>
            <th scope="col">Tipo de exame</th>
            <th scope="col">Última alteração</th>
            <th scope="col">Ações</th>
          </tr>
        </thead>
        <tbody>
          {laudos.map((laudo) => (
            <tr key={laudo.numero}>
              <td>
                {laudo.numero}
                {laudo.exportado ? <span className={estilos.etiqueta}>Exportado</span> : null}
              </td>
              <td className={estilos.texto}>{laudo.nomePaciente}</td>
              <td>{formatarData(laudo.dataNascimento)}</td>
              <td>{formatarData(laudo.dataExame)}</td>
              <td className={estilos.texto}>{laudo.tipoExame}</td>
              <td>
                <DataHoraLocal instante={laudo.atualizadoEm} />
              </td>
              <td>
                {/* O link cobre a linha inteira (via ::after). */}
                {laudo.exportado ? (
                  <a
                    href={caminhoPdf(laudo.numero)}
                    target="_blank"
                    rel="noopener"
                    aria-label={`Visualizar o PDF do laudo ${laudo.numero} em nova aba`}
                    className={`btn btn-sm ${estilos.botaoSecundario} ${estilos.linkLaudo}`}
                  >
                    Visualizar
                  </a>
                ) : (
                  <Link
                    href={`/laudos/${laudo.numero}`}
                    aria-label={`Editar laudo ${laudo.numero}`}
                    className={`btn btn-sm ${estilos.botaoSecundario} ${estilos.linkLaudo}`}
                  >
                    Editar
                  </Link>
                )}
                <button
                  type="button"
                  aria-label={`Excluir laudo ${laudo.numero}`}
                  className={`btn btn-sm btn-outline-danger ${estilos.botaoExcluir}`}
                  disabled={carregando}
                  onClick={() => aoExcluir(laudo)}
                >
                  Excluir
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const semAssinatura = () => () => {};

// O servidor também monta a primeira página, e o fuso dele pode ser outro: lá, fica vazio.
function DataHoraLocal({ instante }: { instante: string }) {
  const texto = useSyncExternalStore(
    semAssinatura,
    () => formatarDataHora(new Date(instante)),
    () => "",
  );
  return <time dateTime={instante}>{texto}</time>;
}
