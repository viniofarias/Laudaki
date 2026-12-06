export type DadosLogin = {
  email: string;
  senha: string;
};

export type ErrosLogin = {
  email?: string;
  senha?: string;
};

// Validação mínima de formato; a checagem real fica com o backend.
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validarLogin({ email, senha }: DadosLogin): ErrosLogin {
  const erros: ErrosLogin = {};
  const emailLimpo = email.trim();

  if (emailLimpo === "") {
    erros.email = "Informe o e-mail.";
  } else if (!FORMATO_EMAIL.test(emailLimpo)) {
    erros.email = "Informe um e-mail válido.";
  }

  if (senha === "") {
    erros.senha = "Informe a senha.";
  }

  return erros;
}
