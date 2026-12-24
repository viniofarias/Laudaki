import { NAO_AUTENTICADO } from "../exames/exames";

// Número do laudo no endereço. Até 15 dígitos, ele cabe sem perda no JavaScript.
export const FORMATO_NUMERO = /^[1-9]\d{0,14}$/;

// Como estão nos campos da tela: vazio não filtra; datas em AAAA-MM-DD.
export interface Filtros {
  numero: string;
  nomePaciente: string;
  dataNascimento: string;
  dataExame: string;
}

export const SEM_FILTROS: Filtros = {
  numero: "",
  nomePaciente: "",
  dataNascimento: "",
  dataExame: "",
};

export interface LaudoListado {
  numero: number;
  nomePaciente: string;
  dataNascimento: string;
  dataExame: string;
  tipoExame: string;
  // Instante em UTC.
  atualizadoEm: string;
  exportado: boolean;
}

// Resposta de POST /laudos/busca.
export interface PaginaLaudos {
  laudos: LaudoListado[];
  total: number;
  totalPaginas: number;
}

export type ResultadoConsulta = PaginaLaudos | typeof NAO_AUTENTICADO | null;

// `null` indica falha: não se sabe se o laudo foi excluído.
export type ResultadoExclusao = "excluido" | "inexistente" | typeof NAO_AUTENTICADO | null;

// `null` indica falha. Os filtros são dados de paciente: vão no corpo, e nunca para o log.
export async function consultarLaudos(
  filtros: Filtros,
  pagina: number,
  token: string,
): Promise<ResultadoConsulta> {
  try {
    const resposta = await fetch(`${process.env.API_URL}/laudos/busca`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        pagina,
        numero: filtros.numero.trim() === "" ? null : Number(filtros.numero),
        nomePaciente: filtros.nomePaciente,
        dataNascimento: filtros.dataNascimento || null,
        dataExame: filtros.dataExame || null,
      }),
    });
    if (resposta.status === 401) return NAO_AUTENTICADO;
    if (!resposta.ok) {
      console.error(`POST /laudos/busca respondeu com status ${resposta.status}`);
      return null;
    }
    const encontrados: PaginaLaudos = await resposta.json();
    return encontrados;
  } catch {
    console.error("Falha ao consultar POST /laudos/busca");
    return null;
  }
}
