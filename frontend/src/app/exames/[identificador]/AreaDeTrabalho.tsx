"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useLayoutEffect, useState, type ReactNode } from "react";
import { aplicarEntrada, criarLaudo } from "../../../motor/motor";
import type { EntradaMotor, Template } from "../../../motor/tipos";
import estilosCabecalho from "../exames.module.css";
import { MolduraCabecalho } from "../MolduraCabecalho";
import { baixarPdf } from "../../laudos/pdf";
import { exportarLaudo, salvarLaudo } from "./acoes";
import { marcacoesPendentes, montarConteudo } from "./conteudo";
import { regraDeDestaque } from "./destaque";
import type { ControleEditor } from "./EditorLaudo";
import { FormularioInformacoes } from "./FormularioInformacoes";
import { ModalSalvamento, type Acao, type EtapaSalvamento } from "./ModalSalvamento";
import { PainelEstruturas } from "./PainelEstruturas";
import {
  formatarDataHora,
  hojeLocal,
  montarPreenchimento,
  restaurarLaudo,
  validarInformacoes,
  type DadosLaudo,
  type Informacoes,
  type LaudoAberto,
  type ResultadoSalvamento,
} from "./salvamento";
import estilos from "./laudo.module.css";

// O Quill usa `document` ao ser importado, então só pode ser carregado no navegador.
const EditorLaudo = dynamic(() => import("./EditorLaudo"), {
  ssr: false,
  loading: () => <p className={estilos.aviso}>Carregando editor...</p>,
});

interface Props {
  template: Template;
  versaoTemplate: number;
  // Montado no servidor, que é quem lê a sessão.
  usuario: ReactNode;
  // Laudo salvo a revisar; ausente ao começar um laudo novo.
  aberto?: LaudoAberto;
  // Ocupa o lugar da tela inteira até o editor ficar pronto.
  carregando?: ReactNode;
}

const SEM_INFORMACOES: Informacoes = { nomePaciente: "", dataNascimento: "", dataExame: "" };

async function tentar(envio: () => Promise<ResultadoSalvamento>): Promise<ResultadoSalvamento> {
  try {
    return await envio();
  } catch {
    // O servidor do Next não respondeu.
    return { erro: "falha" };
  }
}

export function AreaDeTrabalho(props: Props) {
  const [edicao, setEdicao] = useState(0);

  // O Next mantém a tela oculta depois de navegar. Recriar a edição impede que os dados do paciente
  // e o número do laudo sobrevivam e que um novo "Salvar" sobrescreva o laudo de outro paciente.
  useLayoutEffect(() => () => setEdicao((atual) => atual + 1), []);

  return <EdicaoLaudo key={edicao} {...props} />;
}

function EdicaoLaudo({ template, versaoTemplate, usuario, aberto, carregando }: Props) {
  // `null` é o laudo desatualizado, que não tem formulário.
  const [restaurado] = useState(() =>
    aberto ? restaurarLaudo(template, versaoTemplate, aberto) : criarLaudo(template),
  );
  const desatualizado = restaurado === null;
  const [laudo, setLaudo] = useState(() => restaurado ?? criarLaudo(template));
  const [conteudoInicial] = useState(() => aberto?.conteudo.ops ?? montarConteudo(laudo));
  const [editor, setEditor] = useState<ControleEditor | null>(null);
  // `null` é o item "Informações".
  const [selecionada, setSelecionada] = useState<string | null>(
    template.estruturas_anatomicas[0]?.identificador ?? null,
  );
  const [informacoes, setInformacoes] = useState<Informacoes>(() =>
    aberto
      ? {
          nomePaciente: aberto.nomePaciente,
          dataNascimento: aberto.dataNascimento,
          dataExame: aberto.dataExame,
        }
      : SEM_INFORMACOES,
  );
  const [salvo, setSalvo] = useState<{ numero: number; quando: string } | null>(() =>
    aberto
      ? { numero: aberto.numero, quando: formatarDataHora(new Date(aberto.atualizadoEm)) }
      : null,
  );
  // `null` é a modal fechada.
  const [etapa, setEtapa] = useState<EtapaSalvamento | null>(null);
  const [tentouSalvar, setTentouSalvar] = useState(false);

  // Os erros só aparecem depois da tentativa e se atualizam enquanto o usuário corrige.
  const erros = tentouSalvar ? validarInformacoes(informacoes) : {};

  const montarEditor = useCallback((controle: ControleEditor | null) => {
    setEditor(controle);
    if (!controle) return;
    // Aqui, e não no estado inicial: o servidor também o calcula, e o fuso dele pode ser outro.
    setInformacoes((atuais) =>
      atuais.dataExame === "" ? { ...atuais, dataExame: hojeLocal() } : atuais,
    );
  }, []);

  function aplicar(entrada: EntradaMotor) {
    if (!editor) return;
    const novo = aplicarEntrada(laudo, entrada);
    editor.substituir(laudo, novo, entrada.estrutura_anatomica);
    setLaudo(novo);
  }

  function selecionar(estrutura: string | null) {
    if (estrutura === selecionada) return;
    setSelecionada(estrutura);
    if (estrutura !== null) editor?.rolarAte(estrutura);
  }

  function pedirConfirmacao(acao: Acao) {
    if (!editor) return;
    setTentouSalvar(true);
    if (Object.keys(validarInformacoes(informacoes)).length > 0) {
      setSelecionada(null);
      return;
    }
    if (acao === "exportar") {
      const pendencias = marcacoesPendentes(editor.lerConteudo(), template);
      if (pendencias.length > 0) {
        setEtapa({ tipo: "pendencias", pendencias });
        return;
      }
    }
    setEtapa({ tipo: "confirmar", acao });
  }

  function lerDados(conteudo: DadosLaudo["conteudo"]["ops"]): DadosLaudo {
    return {
      ...informacoes,
      tipoExame: template.identificador,
      versaoTemplate: aberto?.versaoTemplate ?? versaoTemplate,
      // Sem formulário, `laudo` tem só as opções padrão: vale o que já estava gravado.
      preenchimento: aberto && desatualizado ? aberto.preenchimento : montarPreenchimento(laudo),
      conteudo: { ops: conteudo },
    };
  }

  function registrarSalvamento(numero: number) {
    const novoSalvo = { numero, quando: formatarDataHora(new Date()) };
    setTentouSalvar(false);
    setSalvo(novoSalvo);
    return novoSalvo;
  }

  async function salvar() {
    if (!editor) return;
    setEtapa({ tipo: "enviando", acao: "salvar" });
    const dados = lerDados(editor.lerConteudo());
    const resultado = await tentar(() => salvarLaudo(salvo?.numero ?? null, dados));
    if ("erro" in resultado) {
      setEtapa({ tipo: "erro", acao: "salvar", erro: resultado.erro });
      return;
    }
    setEtapa({ tipo: "sucesso", ...registrarSalvamento(resultado.numero) });
  }

  async function exportar() {
    if (!editor) return;
    setEtapa({ tipo: "enviando", acao: "exportar" });
    const dados = lerDados(editor.lerConteudo());

    // O laudo novo é criado antes, e a tela guarda o número: se a exportação falhar, ele continua
    // salvo e editável, e a nova tentativa não cria outro.
    let numero = salvo?.numero;
    let salvoAgora = false;
    if (numero === undefined) {
      const criado = await tentar(() => salvarLaudo(null, dados));
      if ("erro" in criado) {
        setEtapa({ tipo: "erro", acao: "exportar", erro: criado.erro });
        return;
      }
      numero = registrarSalvamento(criado.numero).numero;
      salvoAgora = true;
    }

    const numeroDoLaudo = numero;
    const resultado = await tentar(() => exportarLaudo(numeroDoLaudo, dados));
    if ("erro" in resultado) {
      setEtapa({ tipo: "erro", acao: "exportar", erro: resultado.erro, salvoAgora });
      return;
    }
    registrarSalvamento(numeroDoLaudo);
    // Uma falha no download não desfaz a exportação: o PDF pode ser aberto depois pela lista.
    setEtapa({
      tipo: "exportado",
      numero: numeroDoLaudo,
      baixado: await baixarPdf(numeroDoLaudo),
    });
  }

  const oculta = carregando !== undefined && !editor;

  return (
    <>
      {oculta ? carregando : null}
      {/* Montada mesmo oculta: é isso que carrega o editor. */}
      <div hidden={oculta} className={estilos.edicao}>
        <MolduraCabecalho
          item={template.nome}
          etiqueta={
            <span role="status" className={estilosCabecalho.etiqueta} data-salvo={salvo !== null}>
              {salvo
                ? `Laudo nº ${salvo.numero} · Salvo em ${salvo.quando}`
                : "Novo laudo · não salvo"}
            </span>
          }
          acoes={
            <div className={estilosCabecalho.acoes}>
              <button
                type="button"
                className={`${estilosCabecalho.botaoCabecalho} ${estilosCabecalho.botaoSalvar}`}
                disabled={!editor}
                onClick={() => pedirConfirmacao("salvar")}
              >
                <Image src="/icons/save.svg" alt="" width={14} height={14} />
                Salvar
              </button>
              <button
                type="button"
                className={`${estilosCabecalho.botaoCabecalho} ${estilosCabecalho.botaoSalvar} ${estilosCabecalho.botaoExportar}`}
                disabled={!editor}
                onClick={() => pedirConfirmacao("exportar")}
              >
                <Image src="/icons/download.svg" alt="" width={14} height={14} />
                Salvar e Exportar PDF
              </button>
            </div>
          }
          usuario={usuario}
        />
        {Object.keys(erros).length > 0 ? (
          <div role="alert" className={`alert alert-danger ${estilos.erroSalvamento}`}>
            Laudo não salvo. Corrija os campos indicados em Informações.
          </div>
        ) : null}
        <main className={estilos.areaDeTrabalho}>
          <h1 className="visually-hidden">Laudo: {template.nome}</h1>
          {selecionada !== null ? <style>{regraDeDestaque(selecionada)}</style> : null}
          <PainelEstruturas
            laudo={laudo}
            identificador={selecionada}
            desabilitado={!editor}
            desatualizado={desatualizado}
            informacoes={
              <FormularioInformacoes
                informacoes={informacoes}
                erros={erros}
                desabilitado={!editor}
                aoAlterar={setInformacoes}
              />
            }
            aoSelecionar={selecionar}
            aoAlterar={aplicar}
          />
          <section aria-label="Laudo" className={estilos.painelLaudo}>
            <EditorLaudo conteudo={conteudoInicial} aoMontar={montarEditor} />
          </section>
        </main>
      </div>
      {etapa ? (
        <ModalSalvamento
          etapa={etapa}
          numero={salvo?.numero ?? null}
          informacoes={informacoes}
          aoConfirmar={{ salvar, exportar }}
          aoFechar={() => setEtapa(null)}
        />
      ) : null}
    </>
  );
}
