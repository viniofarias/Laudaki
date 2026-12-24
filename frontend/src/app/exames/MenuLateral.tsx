"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import { ModalSaida, type Destino } from "./[identificador]/ModalSaida";
import { abrirModal } from "./abrirModal";
import estilos from "./exames.module.css";

const TELAS = [
  { destino: "/exames", rotulo: "Início" },
  { destino: "/laudos", rotulo: "Laudos" },
] as const;

const EM_BREVE = ["Meu perfil", "Configurações"];

interface Props {
  // Na tela do laudo, sair pode perder alterações: o item escolhido só vale depois da confirmação.
  confirmarSaida?: boolean;
}

export function MenuLateral({ confirmarSaida = false }: Props) {
  // Um destino é a confirmação aberta, já com a barra fechada.
  const [estado, setEstado] = useState<"fechado" | "aberto" | Destino>("fechado");
  const fechar = () => setEstado("fechado");

  // O Next mantém a tela oculta depois de navegar: sem isto, ela voltaria com a barra aberta.
  useLayoutEffect(() => () => setEstado("fechado"), []);

  return (
    <>
      <button
        type="button"
        className={`${estilos.botaoCabecalho} ${estilos.botaoMenu}`}
        aria-label="Abrir menu"
        aria-haspopup="dialog"
        onClick={() => setEstado("aberto")}
      >
        <Image src="/icons/menu.svg" alt="" width={18} height={18} />
      </button>
      {estado === "aberto" ? (
        <Barra aoFechar={fechar} aoEscolher={confirmarSaida ? setEstado : null} />
      ) : null}
      {estado !== "aberto" && estado !== "fechado" ? (
        <ModalSaida destino={estado} aoFechar={fechar} />
      ) : null}
    </>
  );
}

interface PropsBarra {
  aoFechar: () => void;
  // `null` quando a navegação não depende de confirmação.
  aoEscolher: ((destino: Destino) => void) | null;
}

function Barra({ aoFechar, aoEscolher }: PropsBarra) {
  const caminho = usePathname();

  return (
    <dialog
      ref={abrirModal}
      aria-label="Menu"
      className={estilos.barraLateral}
      // O Esc é tratado pelo navegador, que fecha o diálogo.
      onClose={(e) => {
        if (!e.currentTarget.open) aoFechar();
      }}
      // O conteúdo cobre o diálogo inteiro: clique no próprio diálogo é clique no fundo.
      onClick={(e) => {
        if (e.target === e.currentTarget) aoFechar();
      }}
    >
      <div className={estilos.conteudoBarra}>
        <div className={estilos.topoBarra}>
          <span className={estilos.marca}>Laudaki</span>
          <button type="button" className={estilos.botaoCabecalho} onClick={aoFechar}>
            Fechar
          </button>
        </div>
        <nav aria-label="Principal">
          <ul className={estilos.itensBarra}>
            {TELAS.map(({ destino, rotulo }) => (
              <li key={destino}>
                <Link
                  href={destino}
                  className={estilos.itemBarra}
                  aria-current={caminho === destino ? "page" : undefined}
                  // Não é chamado ao abrir em outra aba, que não tira o laudo da tela.
                  onNavigate={(e) => {
                    if (!aoEscolher) return aoFechar();
                    e.preventDefault();
                    aoEscolher(destino);
                  }}
                >
                  {rotulo}
                </Link>
              </li>
            ))}
            {EM_BREVE.map((rotulo) => (
              <li key={rotulo}>
                <button type="button" disabled className={estilos.itemBarra}>
                  {rotulo}
                  <span className={estilos.emBreve}>Em breve</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className={estilos.rodapeBarra}>
          {aoEscolher ? (
            <button
              type="button"
              className={estilos.itemBarra}
              onClick={() => aoEscolher("/sair")}
            >
              Sair
            </button>
          ) : (
            // Formulário comum, sem Server Action: a página recarrega por inteiro e nenhuma tela
            // anterior, com o laudo, fica guardada na memória do Next.
            <form action="/sair" method="post">
              <button type="submit" className={estilos.itemBarra}>
                Sair
              </button>
            </form>
          )}
        </div>
      </div>
    </dialog>
  );
}
