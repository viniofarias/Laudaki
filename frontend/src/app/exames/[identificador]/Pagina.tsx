import { Lora } from "next/font/google";
import type { ReactNode } from "react";
import estilos from "./laudo.module.css";

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

// Moldura da tela do laudo, novo ou salvo, com a fonte do texto do laudo.
export function Pagina({ children }: { children: ReactNode }) {
  return <div className={`${lora.variable} ${estilos.pagina}`}>{children}</div>;
}
