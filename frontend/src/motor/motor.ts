import { ErroMotor } from "./erro";
import {
  achado,
  escolhaPadrao,
  selecaoUnica,
  type EstadoCampo,
  type EstrategiaCampo,
} from "./estrategias";
import type { Campo, EntradaMotor, EstruturaAnatomica, Template } from "./tipos";

export { ErroMotor, escolhaPadrao };
export type { EstadoCampo };

export interface Textos {
  readonly analise: string;
  readonly opiniao: string;
}

type PreenchimentoEstrutura = Readonly<Record<string, EstadoCampo>>;

export interface Laudo {
  readonly template: Template;
  // estrutura anatômica → campo → escolha vigente
  readonly preenchimento: Readonly<Record<string, PreenchimentoEstrutura>>;
  // estrutura anatômica → textos já escritos; cada entrada reescreve só os da sua estrutura
  readonly textos: Readonly<Record<string, Textos>>;
}

// Único ponto em que o tipo do campo decide o comportamento.
function estrategiaDe(campo: Campo): EstrategiaCampo {
  switch (campo.tipo_campo) {
    case "selecao_unica":
      return selecaoUnica(campo);
    case "achado":
      return achado(campo);
  }
}

function escreverEstrutura(
  estrutura: EstruturaAnatomica,
  preenchimento: PreenchimentoEstrutura,
): Textos {
  const fragmentos: string[] = [];
  const linhas: string[] = [];
  const opinioes: string[] = [];
  for (const campo of estrutura.campos) {
    const estrategia = estrategiaDe(campo);
    const estado = preenchimento[campo.identificador];
    const analise = estrategia.analise(estado);
    fragmentos.push(...analise.fragmentos);
    linhas.push(...analise.linhas);
    opinioes.push(...estrategia.opinioes(estado));
  }
  return {
    analise: [fragmentos.join(" "), ...linhas].filter((t) => t !== "").join("\n"),
    opiniao: opinioes.join("\n"),
  };
}

export function criarLaudo(template: Template): Laudo {
  const preenchimento: Record<string, PreenchimentoEstrutura> = {};
  const textos: Record<string, Textos> = {};
  for (const estrutura of template.estruturas_anatomicas) {
    const padrao = Object.fromEntries(
      estrutura.campos.map((campo) => [campo.identificador, estrategiaDe(campo).estadoPadrao()]),
    );
    preenchimento[estrutura.identificador] = padrao;
    textos[estrutura.identificador] = escreverEstrutura(estrutura, padrao);
  }
  return { template, preenchimento, textos };
}

// Não altera o laudo recebido: devolve um novo ou lança ErroMotor.
export function aplicarEntrada(laudo: Laudo, entrada: EntradaMotor): Laudo {
  const { template } = laudo;
  if (entrada.tipo_exame !== template.identificador) {
    throw new ErroMotor(`Tipo de exame "${entrada.tipo_exame}" não existe no template.`);
  }
  const estrutura = template.estruturas_anatomicas.find(
    (e) => e.identificador === entrada.estrutura_anatomica,
  );
  if (!estrutura) {
    throw new ErroMotor(
      `Estrutura anatômica "${entrada.estrutura_anatomica}" não existe no template.`,
    );
  }
  const campo = estrutura.campos.find((c) => c.identificador === entrada.campo);
  if (!campo) {
    throw new ErroMotor(
      `Campo "${entrada.campo}" não existe na estrutura "${estrutura.identificador}".`,
    );
  }

  estrategiaDe(campo).validar(entrada);

  const estado: EstadoCampo = structuredClone({
    opcoes: entrada.opcoes,
    placeholders: entrada.placeholders ?? [],
  });
  const preenchimentoEstrutura = {
    ...laudo.preenchimento[estrutura.identificador],
    [campo.identificador]: estado,
  };
  return {
    template,
    preenchimento: {
      ...laudo.preenchimento,
      [estrutura.identificador]: preenchimentoEstrutura,
    },
    textos: {
      ...laudo.textos,
      [estrutura.identificador]: escreverEstrutura(estrutura, preenchimentoEstrutura),
    },
  };
}

// Só junta os textos já escritos de cada estrutura, na ordem do template.
export function gerarTextos(laudo: Laudo): Textos {
  const { template } = laudo;
  const textos = template.estruturas_anatomicas.map((e) => laudo.textos[e.identificador]);
  const juntar = (partes: string[], separador: string) =>
    partes.filter((t) => t !== "").join(separador);

  return {
    analise: juntar(textos.map((t) => t.analise), "\n\n"),
    opiniao: juntar(textos.map((t) => t.opiniao), "\n") || template.opiniao_padrao,
  };
}
