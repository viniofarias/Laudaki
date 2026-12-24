export const COOKIE_TOKEN = "laudaki_token";

export type DadosToken = {
  nome: string;
  expiraEm: Date;
};

// Só lê o conteúdo, sem conferir a assinatura: quem valida o token é a API, a cada consulta.
// `null` indica token malformado ou expirado.
export function lerToken(token: string | undefined): DadosToken | null {
  const conteudo = token?.split(".")[1];
  if (!conteudo) return null;

  try {
    const dados: unknown = JSON.parse(Buffer.from(conteudo, "base64url").toString("utf8"));
    if (typeof dados !== "object" || dados === null) return null;
    if (!("name" in dados) || typeof dados.name !== "string") return null;
    if (!("exp" in dados) || typeof dados.exp !== "number") return null;

    const expiraEm = new Date(dados.exp * 1000);
    return expiraEm.getTime() > Date.now() ? { nome: dados.name, expiraEm } : null;
  } catch {
    return null;
  }
}
