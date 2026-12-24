import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { EntradaMotor, Template } from "./tipos";

// Lido em tempo de execução (e não importado) porque os arquivos estão fora de frontend/,
// que é o único contexto do build Docker; o next build só faz o type-check deste arquivo.
function lerDoRepositorio(caminhoNaRaiz: string): string {
  // `new URL(..., import.meta.url)` não serve: nos testes com jsdom, o Vite o troca por um recurso.
  return readFileSync(join(import.meta.dirname, "../../..", caminhoNaRaiz), "utf-8");
}

export function carregarTemplateReal(): Template {
  return JSON.parse(lerDoRepositorio("backend/src/Laudaki.Api/Laudos/Templates/abdome_total.json"));
}

export function carregarEntradasDeExemplo(): EntradaMotor[] {
  return JSON.parse(lerDoRepositorio("docs/exemplos/entrada_motor.json"));
}
