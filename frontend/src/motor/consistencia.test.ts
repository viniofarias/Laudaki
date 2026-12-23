import { describe, expect, it } from "vitest";
import { carregarEntradasDeExemplo, carregarTemplateReal } from "./dadosDeTeste";
import { ehCaixaDeSelecao } from "./estrategias";
import { aplicarEntrada, criarLaudo } from "./motor";
import type { Campo } from "./tipos";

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
