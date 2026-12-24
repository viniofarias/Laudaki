"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useLayoutEffect, useState, type ReactNode } from "react";
import { aplicarEntrada, criarLaudo } from "../../../motor/motor";
import type { EntradaMotor, Template } from "../../../motor/tipos";
import estilosCabecalho from "../exames.module.css";
import { MolduraCabecalho } from "../MolduraCabecalho";
import { salvarLaudo } from "./acoes";
import { montarConteudo } from "./conteudo";
import { regraDeDestaque } from "./destaque";
import type { ControleEditor } from "./EditorLaudo";
import { FormularioInformacoes } from "./FormularioInformacoes";
import { ModalSalvamento, type EtapaSalvamento } from "./ModalSalvamento";
import { PainelEstruturas } from "./PainelEstruturas";
import {
  formatarDataHora,
  hojeLocal,
  montarPreenchimento,
  restaurarLaudo,
  validarInformacoes,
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

  function pedirConfirmacao() {
    setTentouSalvar(true);
    if (Object.keys(validarInformacoes(informacoes)).length > 0) {
      setSelecionada(null);
      return;
    }
    setEtapa({ tipo: "confirmar" });
  }

  async function salvar() {
    if (!editor) return;
    setEtapa({ tipo: "enviando" });
    let resultado: ResultadoSalvamento;
    try {
      resultado = await salvarLaudo(salvo?.numero ?? null, {
        ...informacoes,
        tipoExame: template.identificador,
        versaoTemplate: aberto?.versaoTemplate ?? versaoTemplate,
        // Sem formulário, `laudo` tem só as opções padrão: vale o que já estava gravado.
        preenchimento: aberto && desatualizado ? aberto.preenchimento : montarPreenchimento(laudo),
        conteudo: { ops: editor.lerConteudo() },
      });
    } catch {
      // O servidor do Next não respondeu.
      resultado = { erro: "falha" };
    }
    if ("erro" in resultado) {
      setEtapa({ tipo: "erro", erro: resultado.erro });
      return;
    }
    const novoSalvo = { numero: resultado.numero, quando: formatarDataHora(new Date()) };
    setTentouSalvar(false);
    setSalvo(novoSalvo);
    setEtapa({ tipo: "sucesso", ...novoSalvo });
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
            <button
              type="button"
              className={`${estilosCabecalho.botaoCabecalho} ${estilosCabecalho.botaoSalvar}`}
              disabled={!editor}
              onClick={pedirConfirmacao}
            >
              <Image src="/icons/save.svg" alt="" width={14} height={14} />
              Salvar
            </button>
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
          aoConfirmar={salvar}
          aoFechar={() => setEtapa(null)}
        />
      ) : null}
    </>
  );
}
