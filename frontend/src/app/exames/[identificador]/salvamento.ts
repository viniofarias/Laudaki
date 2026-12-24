import type { Op } from "quill";
import { aplicarEntrada, criarLaudo, type EstadoCampo, type Laudo } from "../../../motor/motor";
import type { Template } from "../../../motor/tipos";

export interface Informacoes {
  nomePaciente: string;
  // Datas no formato do `<input type="date">`: AAAA-MM-DD, ou vazio.
  dataNascimento: string;
  dataExame: string;
}

export type ErrosInformacoes = Partial<Record<keyof Informacoes, string>>;

// estrutura anatômica → campo → escolha, na forma das entradas do motor.
export type Preenchimento = Record<string, Record<string, EstadoCampo>>;

// Corpo de POST /laudos e de PUT /laudos/{numero}.
export interface DadosLaudo extends Informacoes {
  tipoExame: string;
  versaoTemplate: number;
  preenchimento: Preenchimento;
  conteudo: { ops: Op[] };
}

// Resposta de GET /laudos/{numero}.
export interface LaudoAberto extends DadosLaudo {
  numero: number;
  // Instante em UTC.
  atualizadoEm: string;
}

export type ErroSalvamento = "sessao_expirada" | "recusado" | "inexistente" | "exportado" | "falha";

export type ResultadoSalvamento = { numero: number } | { erro: ErroSalvamento };

export const MENSAGENS_DE_ERRO: Record<ErroSalvamento, string> = {
  sessao_expirada:
    "Sua sessão expirou. Entre novamente em outra aba e, sem fechar esta, clique em Salvar.",
  recusado: "Os dados foram recusados. Confira as informações e o texto.",
  inexistente: "Ele não foi encontrado entre os seus laudos.",
  exportado:
    "Ele já foi exportado e não pode mais ser alterado. Para ver o PDF, use “Visualizar” na lista de laudos.",
  falha: "Não foi possível concluir o salvamento. Tente novamente em instantes.",
};

export const MENSAGENS_DE_ERRO_NA_EXPORTACAO: Record<ErroSalvamento, string> = {
  ...MENSAGENS_DE_ERRO,
  sessao_expirada:
    "Sua sessão expirou. Entre novamente em outra aba e, sem fechar esta, exporte de novo.",
  recusado:
    "Os dados foram recusados. Confira as informações e o texto: o PDF não aceita emojis nem alguns símbolos.",
  falha: "Não foi possível confirmar a exportação. Tente novamente em instantes.",
};

// Mesmo limite da API.
export const TAMANHO_MAXIMO_NOME = 200;

// `toISOString` daria o dia em UTC, que à noite já é o seguinte no Brasil.
export function hojeLocal(agora = new Date()): string {
  const doisDigitos = (numero: number) => String(numero).padStart(2, "0");
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;
}

// AAAA-MM-DD para DD/MM/AAAA, sem passar por Date, que aplicaria o fuso.
export function formatarData(data: string): string {
  return data.split("-").reverse().join("/");
}

// No fuso do navegador: "23/12/2026 às 22:20".
export function formatarDataHora(momento: Date): string {
  const data = momento.toLocaleDateString("pt-BR");
  const hora = momento.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${data} às ${hora}`;
}

export function validarInformacoes(informacoes: Informacoes): ErrosInformacoes {
  const { nomePaciente, dataNascimento, dataExame } = informacoes;
  const erros: ErrosInformacoes = {};
  const nome = nomePaciente.trim();

  if (nome === "") {
    erros.nomePaciente = "Informe o nome do paciente.";
  } else if (nome.length > TAMANHO_MAXIMO_NOME) {
    erros.nomePaciente = `Use até ${TAMANHO_MAXIMO_NOME} caracteres.`;
  }

  if (dataNascimento === "") {
    erros.dataNascimento = "Informe a data de nascimento.";
  } else if (dataExame !== "" && dataNascimento > dataExame) {
    erros.dataNascimento = "O nascimento não pode ser posterior ao exame.";
  }

  if (dataExame === "") {
    erros.dataExame = "Informe a data do exame.";
  }

  return erros;
}

// Só o que difere da opção padrão do template; o resto é reconstruído a partir dele.
export function montarPreenchimento({ template, preenchimento }: Laudo): Preenchimento {
  const padrao = criarLaudo(template).preenchimento;
  const alterado: Preenchimento = {};
  for (const [estrutura, campos] of Object.entries(preenchimento)) {
    const alterados = Object.entries(campos).filter(
      ([campo, estado]) => JSON.stringify(estado) !== JSON.stringify(padrao[estrutura][campo]),
    );
    if (alterados.length > 0) alterado[estrutura] = Object.fromEntries(alterados);
  }
  return alterado;
}

// Reaplica ao template as escolhas salvas. `null` indica laudo desatualizado: a versão do template
// é outra ou alguma escolha não pode ser aplicada a ele.
export function restaurarLaudo(
  template: Template,
  versaoAtual: number,
  { versaoTemplate, preenchimento }: Pick<LaudoAberto, "versaoTemplate" | "preenchimento">,
): Laudo | null {
  if (versaoTemplate !== versaoAtual) return null;
  try {
    let laudo = criarLaudo(template);
    for (const [estrutura, campos] of Object.entries(preenchimento)) {
      for (const [campo, { opcoes, placeholders }] of Object.entries(campos)) {
        laudo = aplicarEntrada(laudo, {
          tipo_exame: template.identificador,
          estrutura_anatomica: estrutura,
          campo,
          opcoes,
          placeholders: [...placeholders],
        });
      }
    }
    return laudo;
  } catch {
    return null;
  }
}
