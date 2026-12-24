// Token sem assinatura válida: o frontend só lê o conteúdo.
export function criarToken(conteudo: object): string {
  const codificar = (valor: object) => Buffer.from(JSON.stringify(valor)).toString("base64url");
  return `${codificar({ alg: "HS256", typ: "JWT" })}.${codificar(conteudo)}.assinatura`;
}

export function segundosAPartirDeAgora(segundos: number): number {
  return Math.floor(Date.now() / 1000) + segundos;
}
