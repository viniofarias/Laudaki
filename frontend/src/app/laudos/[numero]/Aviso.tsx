import Link from "next/link";
import type { ReactNode } from "react";
import estilos from "../../exames/[identificador]/laudo.module.css";

export function Aviso({ texto, children }: { texto: string; children?: ReactNode }) {
  return (
    <main className={estilos.aviso}>
      <p role="alert">{texto}</p>
      {children}
      <Link href="/laudos">Voltar para os laudos</Link>
    </main>
  );
}

export function Carregando() {
  return (
    <p role="status" className={estilos.carregando}>
      <span className="spinner-border spinner-border-sm" aria-hidden="true" />
      Carregando laudo...
    </p>
  );
}
