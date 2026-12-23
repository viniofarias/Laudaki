import { ErroMotor } from "./erro";
import { preencher, validarPlaceholders } from "./placeholders";
import type {
  CampoAchado,
  CampoSelecaoUnica,
  Constatacoes,
  EntradaMotor,
  EscolhaOpcao,
  Placeholders,
} from "./tipos";

// Escolha vigente de um campo: a última entrada aceita, ou a opção padrão.
export interface EstadoCampo {
  readonly opcoes?: EscolhaOpcao;
  readonly placeholders: readonly Placeholders[];
}

export interface AnaliseCampo {
  // Ficam na linha do parágrafo, separados por espaço.
  fragmentos: string[];
  // Cada uma em nova linha, depois dos fragmentos.
  linhas: string[];
}

export interface EstrategiaCampo {
  estadoPadrao(): EstadoCampo;
  validar(entrada: EntradaMotor): void;
  analise(estado: EstadoCampo): AnaliseCampo;
  opinioes(estado: EstadoCampo): string[];
}

const naoVazio = (texto: string) => texto !== "";

function buscarOpcao<T extends { identificador: string }>(
  campo: { identificador: string; opcoes: readonly T[] },
  identificador: string,
): T {
  const opcao = campo.opcoes.find((o) => o.identificador === identificador);
  if (!opcao) {
    throw new ErroMotor(`Opção "${identificador}" não existe no campo "${campo.identificador}".`);
  }
  return opcao;
}

export function ehCaixaDeSelecao(campo: CampoSelecaoUnica): boolean {
  const identificadores = campo.opcoes.map((o) => o.identificador);
  return (
    identificadores.length === 2 &&
    identificadores.includes("true") &&
    identificadores.includes("false")
  );
}

// Também usada pelo formulário, para preencher os campos filhos de uma opção composta.
export function escolhaPadrao(campo: CampoSelecaoUnica): EscolhaOpcao {
  const opcao = ehCaixaDeSelecao(campo) ? buscarOpcao(campo, "false") : campo.opcoes[0];
  const { identificador } = opcao;
  if ("constatacoes" in opcao) return { identificador };
  return {
    identificador,
    campos_filhos: opcao.campos_filhos.map((filho) => ({
      identificador: filho.identificador,
      opcoes: escolhaPadrao(filho),
    })),
  };
}

// Constatações aplicadas pela escolha, na ordem do template. Lança se a escolha não casa com o template.
function constatacoesAplicadas(campo: CampoSelecaoUnica, escolha: EscolhaOpcao): Constatacoes[] {
  const opcao = buscarOpcao(campo, escolha.identificador);
  const recebidos = escolha.campos_filhos ?? [];
  const filhos = "campos_filhos" in opcao ? opcao.campos_filhos : [];

  for (const recebido of recebidos) {
    if (!filhos.some((filho) => filho.identificador === recebido.identificador)) {
      throw new ErroMotor(
        `Campo filho "${recebido.identificador}" não existe na opção "${escolha.identificador}" do campo "${campo.identificador}".`,
      );
    }
  }

  if ("constatacoes" in opcao) return [opcao.constatacoes];

  return filhos.flatMap((filho) => {
    const recebido = recebidos.find((r) => r.identificador === filho.identificador);
    if (!recebido) {
      throw new ErroMotor(
        `Falta a escolha do campo filho "${filho.identificador}" da opção "${escolha.identificador}".`,
      );
    }
    return constatacoesAplicadas(filho, recebido.opcoes);
  });
}

export function selecaoUnica(campo: CampoSelecaoUnica): EstrategiaCampo {
  const aplicadas = (estado: EstadoCampo) =>
    estado.opcoes ? constatacoesAplicadas(campo, estado.opcoes) : [];

  return {
    estadoPadrao: () => ({ opcoes: escolhaPadrao(campo), placeholders: [] }),

    validar(entrada) {
      if (!entrada.opcoes) {
        throw new ErroMotor(`O campo "${campo.identificador}" exige a opção escolhida.`);
      }
      const placeholders = entrada.placeholders ?? [];
      if (placeholders.length > 1) {
        throw new ErroMotor(
          `O campo "${campo.identificador}" aceita no máximo um objeto de placeholders.`,
        );
      }
      const textos = constatacoesAplicadas(campo, entrada.opcoes).flatMap((c) => [
        c.analise,
        c.opiniao,
      ]);
      validarPlaceholders(placeholders, textos, campo.identificador);
    },

    analise(estado) {
      const valores = estado.placeholders[0];
      return {
        fragmentos: aplicadas(estado)
          .map((c) => preencher(c.analise, valores))
          .filter(naoVazio),
        linhas: [],
      };
    },

    opinioes(estado) {
      const valores = estado.placeholders[0];
      return aplicadas(estado)
        .map((c) => preencher(c.opiniao, valores))
        .filter(naoVazio);
    },
  };
}

export function achado(campo: CampoAchado): EstrategiaCampo {
  const opcaoAplicada = (quantidade: number) =>
    buscarOpcao(campo, quantidade > 1 ? "multiplos" : "unico");

  return {
    estadoPadrao: () => ({ placeholders: [] }),

    validar(entrada) {
      if (entrada.opcoes) {
        throw new ErroMotor(
          `O achado "${campo.identificador}" não recebe opção: ela vem da quantidade de placeholders.`,
        );
      }
      const placeholders = entrada.placeholders ?? [];
      if (placeholders.length === 0) return;
      const { analise, opiniao } = opcaoAplicada(placeholders.length).constatacoes;
      validarPlaceholders(placeholders, [analise, opiniao], campo.identificador);
    },

    analise(estado) {
      if (estado.placeholders.length === 0) return { fragmentos: [], linhas: [] };
      const { analise } = opcaoAplicada(estado.placeholders.length).constatacoes;
      return {
        fragmentos: [],
        linhas: [campo.introducao, ...estado.placeholders.map((v) => preencher(analise, v))],
      };
    },

    // A opinião de achado não tem placeholders (convenção do template) e sai uma só vez.
    opinioes(estado) {
      if (estado.placeholders.length === 0) return [];
      const { opiniao } = opcaoAplicada(estado.placeholders.length).constatacoes;
      return [opiniao].filter(naoVazio);
    },
  };
}
