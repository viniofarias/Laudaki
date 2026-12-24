import type { Template } from "../../motor/tipos";

export type EstruturaAnatomica = {
  identificador: string;
  nome: string;
};

export type Exame = {
  identificador: string;
  nome: string;
  descricao: string;
  estruturas: EstruturaAnatomica[];
};

// A API recusou o token: a página redireciona para o login.
export const NAO_AUTENTICADO = "nao_autenticado";

function autorizacao(token: string): RequestInit {
  return { headers: { Authorization: `Bearer ${token}` } };
}

export async function listarExames(
  token: string,
): Promise<Exame[] | typeof NAO_AUTENTICADO | null> {
  // `null` indica falha: a página mostra uma mensagem amigável e o detalhe fica no log do servidor.
  try {
    const resposta = await fetch(`${process.env.API_URL}/exames`, autorizacao(token));
    if (resposta.status === 401) return NAO_AUTENTICADO;
    if (!resposta.ok) {
      console.error(`GET /exames respondeu com status ${resposta.status}`);
      return null;
    }
    const exames: Exame[] = await resposta.json();
    return exames;
  } catch (erro) {
    console.error("Falha ao consultar GET /exames", erro);
    return null;
  }
}

// Resposta de GET /exames/{identificador}.
export type TemplateExame = {
  versao: number;
  template: Template;
};

const FORMATO_IDENTIFICADOR = /^[a-z0-9_]+$/;

export async function buscarTemplate(
  identificador: string,
  token: string,
): Promise<TemplateExame | "inexistente" | typeof NAO_AUTENTICADO | null> {
  // O valor vem da URL. Só codificá-lo não basta: ".." passaria e mudaria o caminho da chamada.
  if (!FORMATO_IDENTIFICADOR.test(identificador)) return "inexistente";

  try {
    const resposta = await fetch(
      `${process.env.API_URL}/exames/${identificador}`,
      autorizacao(token),
    );
    if (resposta.status === 401) return NAO_AUTENTICADO;
    if (resposta.status === 404) return "inexistente";
    if (!resposta.ok) {
      console.error(`GET /exames/${identificador} respondeu com status ${resposta.status}`);
      return null;
    }
    const exame: TemplateExame = await resposta.json();
    return exame;
  } catch (erro) {
    console.error(`Falha ao consultar GET /exames/${identificador}`, erro);
    return null;
  }
}

export function dividirEstruturas(
  estruturas: EstruturaAnatomica[],
  limite: number,
): { visiveis: EstruturaAnatomica[]; ocultas: EstruturaAnatomica[] } {
  return { visiveis: estruturas.slice(0, limite), ocultas: estruturas.slice(limite) };
}

const MARCAS_DIACRITICAS = /[\u0300-\u036f]/g;

function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(MARCAS_DIACRITICAS, "").toLowerCase().trim();
}

export function filtrarExames(exames: Exame[], busca: string): Exame[] {
  const termo = normalizar(busca);
  if (termo === "") return exames;
  return exames.filter((exame) => normalizar(exame.nome).includes(termo));
}
