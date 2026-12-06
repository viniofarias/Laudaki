"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { validarLogin } from "./validacao";
import estilos from "./login.module.css";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [tentouEnviar, setTentouEnviar] = useState(false);

  // Erros só aparecem depois da primeira tentativa e se atualizam enquanto o usuário corrige.
  const erros = tentouEnviar ? validarLogin({ email, senha }) : {};

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    // Sem autenticação nesta etapa: não chama o backend nem navega.
    setTentouEnviar(true);
  }

  return (
    <form noValidate onSubmit={enviar}>
      <div className="mb-3">
        <label htmlFor="login-email" className={estilos.rotulo}>
          E-mail
        </label>
        <div className={estilos.campo}>
          <Image src="/icons/mail.svg" alt="" width={16} height={16} className={estilos.iconeCampo} />
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="seu@email.com"
            className={`form-control ${estilos.entrada} ${erros.email ? "is-invalid" : ""}`}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={erros.email ? true : undefined}
            aria-describedby={erros.email ? "login-email-erro" : undefined}
          />
        </div>
        {erros.email ? (
          <div id="login-email-erro" className="invalid-feedback d-block">
            {erros.email}
          </div>
        ) : null}
      </div>

      <div className="mb-2">
        <label htmlFor="login-senha" className={estilos.rotulo}>
          Senha
        </label>
        <div className={estilos.campo}>
          <Image src="/icons/lock.svg" alt="" width={16} height={16} className={estilos.iconeCampo} />
          <input
            id="login-senha"
            type={mostrarSenha ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            className={`form-control ${estilos.entrada} ${estilos.entradaComAcao} ${erros.senha ? "is-invalid" : ""}`}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            aria-invalid={erros.senha ? true : undefined}
            aria-describedby={erros.senha ? "login-senha-erro" : undefined}
          />
          <button
            type="button"
            className={estilos.acaoCampo}
            onClick={() => setMostrarSenha((atual) => !atual)}
            aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={mostrarSenha}
          >
            <Image
              src={mostrarSenha ? "/icons/eye-off.svg" : "/icons/eye.svg"}
              alt=""
              width={16}
              height={16}
            />
          </button>
        </div>
        {erros.senha ? (
          <div id="login-senha-erro" className="invalid-feedback d-block">
            {erros.senha}
          </div>
        ) : null}
      </div>

      <div className="d-flex justify-content-end mb-4">
        <button type="button" className={estilos.link}>
          Esqueci minha senha
        </button>
      </div>

      <button type="submit" className={`btn w-100 ${estilos.botaoPrimario}`}>
        Entrar
      </button>
    </form>
  );
}
