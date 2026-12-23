import { trechoDe } from "./conteudo";

// O identificador vem do template: escapado, não consegue encerrar o seletor nem a regra.
function escapar(texto: string): string {
  return texto.replace(/[^\w:-]/gu, (c) => `\\${c.codePointAt(0)?.toString(16)} `);
}

// Regra que destaca os trechos da estrutura; o visual fica em laudo.module.css. Uma classe nas
// linhas não serviria: o Quill a copiaria junto com o texto.
export function regraDeDestaque(estrutura: string): string {
  const [analise, opiniao] = (["analise", "opiniao"] as const).map(
    (secao) => `[data-trecho="${escapar(trechoDe(secao, estrutura))}"]`,
  );
  return [
    `${analise}, ${opiniao} { --destaque-fundo: var(--fundo-ativo); --destaque-barra: var(--laudaki-primaria); }`,
    // Linhas seguidas do mesmo trecho: cobre a margem entre elas, para a barra ficar contínua.
    `${analise} + ${analise}, ${opiniao} + ${opiniao} { --destaque-acima: -12px; }`,
  ].join("\n");
}
