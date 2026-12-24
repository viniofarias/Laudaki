// Usada como `ref`, com identidade estável: roda só ao montar e ao desmontar o diálogo.
export function abrirModal(modal: HTMLDialogElement) {
  modal.showModal();
  // Fechar antes de sair da página devolve o foco ao botão que abriu a modal.
  return () => modal.close();
}
