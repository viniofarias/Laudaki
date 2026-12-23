import { ErroMotor } from "./erro";
import type { Placeholders, ValorPlaceholder } from "./tipos";

const MARCACAO = /\{([^{}]+)\}/g;

export function formatarValor(valor: ValorPlaceholder): string {
  if (typeof valor === "string") return valor;
  if (valor.length <= 1) return valor[0] ?? "";
  return `${valor.slice(0, -1).join(", ")} e ${valor[valor.length - 1]}`;
}

// Valor ausente ou vazio mantém a marcação visível até ser preenchida.
export function preencher(texto: string, valores: Placeholders | undefined): string {
  return texto.replace(MARCACAO, (marcacao, nome: string) => {
    if (!valores || !Object.hasOwn(valores, nome)) return marcacao;
    const formatado = formatarValor(valores[nome]);
    return formatado === "" ? marcacao : formatado;
  });
}

export function nomesNosTextos(textos: readonly string[]): Set<string> {
  const nomes = new Set<string>();
  for (const texto of textos) {
    for (const [, nome] of texto.matchAll(MARCACAO)) nomes.add(nome);
  }
  return nomes;
}

export function validarPlaceholders(
  objetos: readonly Placeholders[],
  textosAplicados: readonly string[],
  campo: string,
): void {
  const existentes = nomesNosTextos(textosAplicados);
  for (const objeto of objetos) {
    for (const nome of Object.keys(objeto)) {
      if (!existentes.has(nome)) {
        throw new ErroMotor(
          `Placeholder "${nome}" não existe nos textos aplicados pelo campo "${campo}".`,
        );
      }
    }
  }
}
