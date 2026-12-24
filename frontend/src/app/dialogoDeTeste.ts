// O jsdom não implementa `showModal` nem `close`: aqui só o que as telas usam.
// O Esc, que no navegador fecha o diálogo, é simulado com `close()`.
export function simularDialogo() {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return;
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
}
