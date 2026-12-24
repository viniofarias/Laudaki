import type { Metadata } from "next";
import { Suspense } from "react";
import { Pagina } from "../../exames/[identificador]/Pagina";
import { Cabecalho, Usuario } from "../../exames/Cabecalho";
import { FORMATO_NUMERO } from "../laudos";
import { Aviso, Carregando } from "./Aviso";
import { LaudoSalvo } from "./LaudoSalvo";

export const metadata: Metadata = {
  title: "Editar Laudo · Laudaki",
};

export default function LaudoSalvoPage({ params }: PageProps<"/laudos/[numero]">) {
  return (
    <Pagina>
      <Suspense
        fallback={
          <>
            <Cabecalho />
            <Carregando />
          </>
        }
      >
        {params.then(({ numero }) =>
          FORMATO_NUMERO.test(numero) ? (
            <LaudoSalvo
              key={numero}
              numero={Number(numero)}
              cabecalho={<Cabecalho />}
              usuario={<Usuario confirmarSaida />}
            />
          ) : (
            <>
              <Cabecalho />
              <Aviso texto="Laudo não encontrado." />
            </>
          ),
        )}
      </Suspense>
    </Pagina>
  );
}
