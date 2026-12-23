import { describe, expect, it } from "vitest";
import { carregarEntradasDeExemplo, carregarTemplateReal } from "./dadosDeTeste";
import { ehCaixaDeSelecao } from "./estrategias";
import { aplicarEntrada, criarLaudo } from "./motor";
import { nomesNosTextos } from "./placeholders";
import type { Campo, DeclaracaoPlaceholder, OpcaoFolha } from "./tipos";

// Seção 10: cada exemplo, isoladamente, sobre o template carregado no banco.
describe("consistência entre template do backend e entrada_motor.json", () => {
  const template = carregarTemplateReal();
  const entradas = carregarEntradasDeExemplo();

  it("há exemplos para verificar", () => {
    expect(entradas.length).toBeGreaterThan(0);
  });

  it.each(entradas)("aceita $estrutura_anatomica / $campo", (entrada) => {
    expect(() => aplicarEntrada(criarLaudo(template), entrada)).not.toThrow();
  });
});

// Caminho de cada opção cujo identificador já apareceu no mesmo campo, incluindo os campos filhos.
function opcoesRepetidas(campo: Campo, caminhoPai: string): string[] {
  const caminho = `${caminhoPai}/${campo.identificador}`;
  const vistos = new Set<string>();
  return campo.opcoes.flatMap((opcao) => {
    const caminhoOpcao = `${caminho}/${opcao.identificador}`;
    const repetida = vistos.has(opcao.identificador) ? [caminhoOpcao] : [];
    vistos.add(opcao.identificador);
    const filhos = "campos_filhos" in opcao ? opcao.campos_filhos : [];
    return [...repetida, ...filhos.flatMap((filho) => opcoesRepetidas(filho, caminhoOpcao))];
  });
}

describe("identificadores das opções no template do backend", () => {
  it("nenhum campo ou campo filho repete o identificador de uma opção", () => {
    const repetidas = carregarTemplateReal().estruturas_anatomicas.flatMap((estrutura) =>
      estrutura.campos.flatMap((campo) => opcoesRepetidas(campo, estrutura.identificador)),
    );
    expect(repetidas).toEqual([]);
  });
});

const semNome = (item: { nome?: string }) => !item.nome?.trim();

// Caminho de cada campo, campo filho ou opção sem o `nome` exigido na seção 1.
function nomesFaltandoNoCampo(campo: Campo, caminhoPai: string): string[] {
  const caminho = `${caminhoPai}/${campo.identificador}`;
  const faltando = semNome(campo) ? [caminho] : [];
  if (campo.tipo_campo === "achado") return faltando;

  const exigeNomeNaOpcao = !ehCaixaDeSelecao(campo);
  const nasOpcoes = campo.opcoes.flatMap((opcao) => {
    const caminhoOpcao = `${caminho}/${opcao.identificador}`;
    const filhos = "campos_filhos" in opcao ? opcao.campos_filhos : [];
    return [
      ...(exigeNomeNaOpcao && semNome(opcao) ? [caminhoOpcao] : []),
      ...filhos.flatMap((filho) => nomesFaltandoNoCampo(filho, caminhoOpcao)),
    ];
  });
  return [...faltando, ...nasOpcoes];
}

describe("nomes de exibição no template do backend", () => {
  it("não falta nenhum nome exigido", () => {
    const template = carregarTemplateReal();
    const faltando = [
      ...(semNome(template) ? [template.identificador] : []),
      ...template.estruturas_anatomicas.flatMap((estrutura) => [
        ...(semNome(estrutura) ? [estrutura.identificador] : []),
        ...estrutura.campos.flatMap((campo) => nomesFaltandoNoCampo(campo, estrutura.identificador)),
      ]),
    ];
    expect(faltando).toEqual([]);
  });
});

// O template é lido de um JSON: os tipos não garantem os valores, por isso são conferidos aqui.
const CONTROLES_DE_CAMPO: readonly string[] = ["radio", "dropdown", "checkbox"];
const CONTROLES_COM_OPCOES: readonly string[] = ["dropdown", "radio", "caixas"];
const CONTROLES_SEM_OPCOES: readonly string[] = ["texto", "numero"];

function problemasNaDeclaracao(declaracao: DeclaracaoPlaceholder, caminhoPai: string): string[] {
  const caminho = `${caminhoPai}/{${declaracao.identificador}}`;
  const { controle } = declaracao;
  const pedeOpcoes = CONTROLES_COM_OPCOES.includes(controle);
  const opcoes = "opcoes" in declaracao ? declaracao.opcoes : undefined;
  return [
    ...(semNome(declaracao) ? [`${caminho}: sem nome`] : []),
    ...(!pedeOpcoes && !CONTROLES_SEM_OPCOES.includes(controle)
      ? [`${caminho}: controle inválido (${controle})`]
      : []),
    ...(pedeOpcoes && !opcoes?.length ? [`${caminho}: sem opcoes`] : []),
    ...(!pedeOpcoes && opcoes !== undefined ? [`${caminho}: opcoes indevidas`] : []),
  ];
}

// Compara os placeholders declarados com os usados nos textos de uma opção.
function problemasNosTextos(
  { constatacoes }: OpcaoFolha,
  declaracoes: readonly DeclaracaoPlaceholder[],
  caminho: string,
): string[] {
  const usados = nomesNosTextos([constatacoes.analise, constatacoes.opiniao]);
  const declarados = declaracoes.map((d) => d.identificador);
  return [
    ...[...usados]
      .filter((nome) => !declarados.includes(nome))
      .map((nome) => `${caminho}/{${nome}}: não declarado`),
    ...declarados
      .filter((nome) => !usados.has(nome))
      .map((nome) => `${caminho}/{${nome}}: declarado sem uso`),
    ...declarados
      .filter((nome, i) => declarados.indexOf(nome) !== i)
      .map((nome) => `${caminho}/{${nome}}: declarado mais de uma vez`),
  ];
}

function problemasNoCampo(campo: Campo, caminhoPai: string): string[] {
  const caminho = `${caminhoPai}/${campo.identificador}`;

  if (campo.tipo_campo === "achado") {
    const declaracoes = campo.placeholders ?? [];
    return [
      ...("controle" in campo ? [`${caminho}: achado com controle`] : []),
      ...declaracoes.flatMap((d) => problemasNaDeclaracao(d, caminho)),
      ...campo.opcoes.flatMap((opcao) =>
        problemasNosTextos(opcao, declaracoes, `${caminho}/${opcao.identificador}`),
      ),
    ];
  }

  const controleValido =
    CONTROLES_DE_CAMPO.includes(campo.controle) &&
    (campo.controle === "checkbox") === ehCaixaDeSelecao(campo);
  return [
    ...(controleValido ? [] : [`${caminho}: controle inválido (${campo.controle})`]),
    ...campo.opcoes.flatMap((opcao) => {
      const caminhoOpcao = `${caminho}/${opcao.identificador}`;
      if ("campos_filhos" in opcao) {
        return opcao.campos_filhos.flatMap((filho) => problemasNoCampo(filho, caminhoOpcao));
      }
      const declaracoes = opcao.placeholders ?? [];
      return [
        ...declaracoes.flatMap((d) => problemasNaDeclaracao(d, caminhoOpcao)),
        ...problemasNosTextos(opcao, declaracoes, caminhoOpcao),
      ];
    }),
  ];
}

// Seção 5.4.
describe("declaração para o formulário no template do backend", () => {
  it("controles e placeholders estão declarados conforme as regras", () => {
    const problemas = carregarTemplateReal().estruturas_anatomicas.flatMap((estrutura) =>
      estrutura.campos.flatMap((campo) => problemasNoCampo(campo, estrutura.identificador)),
    );
    expect(problemas).toEqual([]);
  });
});
