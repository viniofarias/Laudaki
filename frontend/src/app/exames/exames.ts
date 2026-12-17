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

export async function listarExames(): Promise<Exame[] | null> {
  // `null` indica falha: a página mostra uma mensagem amigável e o detalhe fica no log do servidor.
  try {
    const resposta = await fetch(`${process.env.API_URL}/exames`);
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
