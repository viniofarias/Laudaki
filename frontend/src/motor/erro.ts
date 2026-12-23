export class ErroMotor extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroMotor";
  }
}
