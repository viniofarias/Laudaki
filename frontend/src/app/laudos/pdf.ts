export function caminhoPdf(numero: number): string {
  return `/laudos/${numero}/pdf`;
}

// Baixa pela rota do Next, que lê o cookie da sessão. Falso se o PDF não veio.
export async function baixarPdf(numero: number): Promise<boolean> {
  try {
    const resposta = await fetch(caminhoPdf(numero));
    // Sem sessão, a rota leva ao login, que responde com sucesso e não é um PDF.
    if (!resposta.ok || resposta.headers.get("Content-Type") !== "application/pdf") return false;
    const endereco = URL.createObjectURL(await resposta.blob());
    const link = document.createElement("a");
    link.href = endereco;
    link.download = `laudo-${numero}.pdf`;
    link.click();
    // Com folga: alguns navegadores só leem o arquivo depois do clique.
    setTimeout(() => URL.revokeObjectURL(endereco), 60_000);
    return true;
  } catch {
    return false;
  }
}
