import { escolhaPadrao } from "../../../motor/motor";
import type {
  CampoAchado,
  CampoSelecaoUnica,
  DeclaracaoPlaceholder,
  EntradaMotor,
  EscolhaOpcao,
  Placeholders,
  ValorPlaceholder,
} from "../../../motor/tipos";

// Ao escolher uma opção composta, os campos filhos já entram com a opção padrão de cada um.
export function escolherOpcao(campo: CampoSelecaoUnica, identificador: string): EscolhaOpcao {
  const opcao = campo.opcoes.find((o) => o.identificador === identificador);
  if (!opcao || !("campos_filhos" in opcao)) return { identificador };
  return {
    identificador,
    campos_filhos: opcao.campos_filhos.map((filho) => ({
      identificador: filho.identificador,
      opcoes: escolhaPadrao(filho),
    })),
  };
}

export function trocarFilho(
  escolha: EscolhaOpcao,
  identificador: string,
  opcoes: EscolhaOpcao,
): EscolhaOpcao {
  return {
    ...escolha,
    campos_filhos: escolha.campos_filhos?.map((filho) =>
      filho.identificador === identificador ? { identificador, opcoes } : filho,
    ),
  };
}

function placeholdersDaEscolha(
  campo: CampoSelecaoUnica,
  escolha: EscolhaOpcao,
): DeclaracaoPlaceholder[] {
  const opcao = campo.opcoes.find((o) => o.identificador === escolha.identificador);
  if (!opcao) return [];
  if ("constatacoes" in opcao) return opcao.placeholders ?? [];
  return opcao.campos_filhos.flatMap((filho) => {
    const recebido = escolha.campos_filhos?.find((f) => f.identificador === filho.identificador);
    return recebido ? placeholdersDaEscolha(filho, recebido.opcoes) : [];
  });
}

// Tira só os valores da escolha que sai; os dos outros campos filhos permanecem.
export function descartarPlaceholders(
  campo: CampoSelecaoUnica,
  escolha: EscolhaOpcao,
  valores: Placeholders,
): Placeholders {
  const deSaida = placeholdersDaEscolha(campo, escolha).map((p) => p.identificador);
  return Object.fromEntries(Object.entries(valores).filter(([nome]) => !deSaida.includes(nome)));
}

export interface AlteracaoCampo {
  opcoes: EscolhaOpcao;
  valores: Placeholders;
}

export function montarEntrada(
  tipoExame: string,
  estrutura: string,
  campo: CampoSelecaoUnica,
  { opcoes, valores }: AlteracaoCampo,
): EntradaMotor {
  // O motor recusa placeholder que não esteja nos textos aplicados: os da opção anterior saem aqui.
  const vigentes = placeholdersDaEscolha(campo, opcoes)
    .filter(({ identificador }) => Object.hasOwn(valores, identificador))
    .map(({ identificador }) => [identificador, valores[identificador]] as const);
  return {
    tipo_exame: tipoExame,
    estrutura_anatomica: estrutura,
    campo: campo.identificador,
    opcoes,
    placeholders: vigentes.length > 0 ? [Object.fromEntries(vigentes)] : [],
  };
}

// A lista vai completa: ela substitui a anterior, e a quantidade de itens define a opção do achado.
export function montarEntradaAchado(
  tipoExame: string,
  estrutura: string,
  campo: CampoAchado,
  itens: readonly Placeholders[],
): EntradaMotor {
  return {
    tipo_exame: tipoExame,
    estrutura_anatomica: estrutura,
    campo: campo.identificador,
    placeholders: [...itens],
  };
}

export function alterarItem(
  itens: readonly Placeholders[],
  indice: number,
  identificador: string,
  valor: ValorPlaceholder,
): Placeholders[] {
  return itens.map((item, i) => (i === indice ? { ...item, [identificador]: valor } : item));
}

// Mantém a ordem do template, qualquer que seja a ordem dos cliques.
export function alternarCaixa(opcoes: string[], marcadas: string[], opcao: string): string[] {
  return opcoes.filter((o) => (o === opcao ? !marcadas.includes(o) : marcadas.includes(o)));
}

// Devolve o número com vírgula decimal, ou `null` quando o texto não é um número.
// Aceita os estados intermediários da digitação, como "" e "6,".
export function lerNumero(texto: string): string | null {
  const numero = texto.trim().replace(".", ",");
  return /^\d*(,\d*)?$/.test(numero) ? numero : null;
}

// Soma só na parte inteira, o que preserva as casas decimais como foram digitadas.
export function somarPasso(numero: string, passo: 1 | -1): string {
  const [inteiro, decimais] = numero.split(",");
  const resultado = Number(inteiro) + passo;
  if (resultado < 0) return numero;
  return decimais ? `${resultado},${decimais}` : String(resultado);
}

// Completa o que ficou pela metade: "6," vira "6" e ",5" vira "0,5".
export function completarNumero(numero: string): string {
  const [inteiro, decimais] = numero.split(",");
  return decimais ? `${inteiro || "0"},${decimais}` : inteiro;
}
