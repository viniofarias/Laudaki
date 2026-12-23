// Formato do template (docs/exemplos/template_abdome_total.json).

export interface Constatacoes {
  analise: string;
  opiniao: string;
}

// `controle` e `placeholders` servem só ao formulário; o motor os ignora (REGRAS_DO_MOTOR.md, seção 5.4).

export type ControleCampo = "radio" | "dropdown" | "checkbox";

export type DeclaracaoPlaceholder = {
  identificador: string;
  nome: string;
} & (
  | { controle: "texto" | "numero" }
  | { controle: "dropdown" | "radio" | "caixas"; opcoes: string[] }
);

export interface OpcaoFolha {
  identificador: string;
  // Ausente nas opções de caixa de seleção e de achado.
  nome?: string;
  // No achado, a declaração fica no campo.
  placeholders?: DeclaracaoPlaceholder[];
  constatacoes: Constatacoes;
}

export interface OpcaoComposta {
  identificador: string;
  nome: string;
  campos_filhos: CampoSelecaoUnica[];
}

export type Opcao = OpcaoFolha | OpcaoComposta;

export interface CampoSelecaoUnica {
  identificador: string;
  nome: string;
  tipo_campo: "selecao_unica";
  controle: ControleCampo;
  opcoes: Opcao[];
}

export interface CampoAchado {
  identificador: string;
  nome: string;
  tipo_campo: "achado";
  introducao: string;
  // Vale para `unico` e `multiplos`.
  placeholders?: DeclaracaoPlaceholder[];
  // `unico` e `multiplos`.
  opcoes: OpcaoFolha[];
}

export type Campo = CampoSelecaoUnica | CampoAchado;

export interface EstruturaAnatomica {
  identificador: string;
  nome: string;
  descricao?: string;
  campos: Campo[];
}

export interface Template {
  identificador: string;
  nome: string;
  descricao?: string;
  opiniao_padrao: string;
  estruturas_anatomicas: EstruturaAnatomica[];
}

// Formato da entrada do motor (docs/exemplos/entrada_motor.json).

export type ValorPlaceholder = string | string[];

export type Placeholders = Record<string, ValorPlaceholder>;

export interface EscolhaCampoFilho {
  identificador: string;
  opcoes: EscolhaOpcao;
}

export interface EscolhaOpcao {
  identificador: string;
  campos_filhos?: EscolhaCampoFilho[];
}

export interface EntradaMotor {
  tipo_exame: string;
  estrutura_anatomica: string;
  campo: string;
  opcoes?: EscolhaOpcao;
  placeholders?: Placeholders[];
}
