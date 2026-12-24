import type { Metadata } from "next";
import { Lora } from "next/font/google";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { exigirSessao } from "../../../acesso/sessao";
import { Cabecalho, Usuario } from "../Cabecalho";
import { buscarTemplate, NAO_AUTENTICADO } from "../exames";
import { AreaDeTrabalho } from "./AreaDeTrabalho";
import estilos from "./laudo.module.css";

export const metadata: Metadata = {
  title: "Editar Laudo · Laudaki",
};

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

export default function LaudoPage({ params }: PageProps<"/exames/[identificador]">) {
  return (
    <div className={`${lora.variable} ${estilos.pagina}`}>
      <Suspense
        fallback={
          <>
            <Cabecalho />
            <p className={estilos.aviso}>Carregando exame...</p>
          </>
        }
      >
        {params.then(({ identificador }) => (
          <Exame identificador={identificador} />
        ))}
      </Suspense>
    </div>
  );
}

async function Exame({ identificador }: { identificador: string }) {
  const { token } = await exigirSessao();
  const exame = await buscarTemplate(identificador, token);

  if (exame === NAO_AUTENTICADO) redirect("/login");
  if (exame === null) {
    return <Aviso texto="Não foi possível carregar o exame. Tente novamente em instantes." />;
  }
  if (exame === "inexistente") {
    return <Aviso texto="Exame não encontrado." />;
  }
  return (
    <AreaDeTrabalho
      template={exame.template}
      versaoTemplate={exame.versao}
      usuario={<Usuario confirmarSaida />}
    />
  );
}

function Aviso({ texto }: { texto: string }) {
  return (
    <>
      <Cabecalho />
      <main className={estilos.aviso}>
        <p>{texto}</p>
        <Link href="/exames">Voltar para a seleção de exames</Link>
      </main>
    </>
  );
}
