import type { Metadata } from "next";
import Image from "next/image";
import { LoginForm } from "./LoginForm";
import estilos from "./login.module.css";

export const metadata: Metadata = {
  title: "Entrar · Laudaki",
};

const DESTAQUES = [
  { icone: "/icons/check-circle.svg", texto: "CFM padronizado" },
  { icone: "/icons/shield.svg", texto: "LGPD compliant" },
  { icone: "/icons/zap.svg", texto: "Exportação instantânea" },
];

function Marca({ clara }: { clara: boolean }) {
  return (
    <div className="d-flex align-items-center gap-2">
      <span className={`${estilos.marca} ${clara ? estilos.marcaClara : ""}`}>Laudaki</span>
      <span className={estilos.selo}>Medical</span>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="container-fluid p-0">
      <div className="row g-0 min-vh-100">
        <section className={`col-lg-7 d-none d-lg-block ${estilos.painel}`}>
          {/* Lazy (padrão) de propósito: abaixo de lg o painel fica oculto e a imagem não é baixada. */}
          <Image
            src="/images/login-hero.png"
            alt=""
            fill
            sizes="58vw"
            className={estilos.painelImagem}
          />
          <div className={estilos.painelSobreposicao} />
          <div className={estilos.painelTopo}>
            <Marca clara />
          </div>
          <div className={estilos.painelRodape}>
            <span className={estilos.pilula}>
              <span className={estilos.pilulaPonto} />
              Plataforma de laudos ultrassonográficos
            </span>
            <h2 className={estilos.painelTitulo}>
              Laudos de ultrassonografia com precisão e agilidade.
            </h2>
            <p className={estilos.painelTexto}>
              Parametrize, gere e exporte laudos médicos padronizados em segundos.
            </p>
            <ul className={estilos.destaques}>
              {DESTAQUES.map(({ icone, texto }) => (
                <li key={texto}>
                  <Image src={icone} alt="" width={14} height={14} />
                  {texto}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <div className={`col-12 col-lg-5 ${estilos.ladoFormulario}`}>
          <div className={estilos.cartao}>
            <div className="d-lg-none mb-5">
              <Marca clara={false} />
            </div>

            <header className="mb-4">
              <h1 className={estilos.titulo}>Bem-vindo de volta</h1>
              <p className={estilos.subtitulo}>Acesse sua conta para continuar</p>
            </header>

            <LoginForm />

            <div className={estilos.divisor}>
              <span>ou</span>
            </div>

            <button type="button" className={`btn w-100 ${estilos.botaoSecundario}`}>
              Criar conta
            </button>

            <footer className={estilos.rodape}>
              © 2025 Laudaki •{" "}
              <button type="button" className={estilos.linkRodape}>
                Termos de Uso
              </button>{" "}
              •{" "}
              <button type="button" className={estilos.linkRodape}>
                Política de Privacidade
              </button>
            </footer>
          </div>
        </div>
      </div>
    </main>
  );
}
