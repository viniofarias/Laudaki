import { readFileSync } from "node:fs";
import type { EntradaMotor, Template } from "./tipos";

// Lido em tempo de execução (e não importado) porque os arquivos estão fora de frontend/,
// que é o único contexto do build Docker; o next build só faz o type-check deste arquivo.
function lerDoRepositorio(caminhoNaRaiz: string): string {
  return readFileSync(new URL(`../../../${caminhoNaRaiz}`, import.meta.url), "utf-8");
}

export function carregarTemplateReal(): Template {
  return JSON.parse(lerDoRepositorio("backend/src/Laudaki.Api/Laudos/Templates/abdome_total.json"));
}

export function carregarEntradasDeExemplo(): EntradaMotor[] {
  return JSON.parse(lerDoRepositorio("docs/exemplos/entrada_motor.json"));
}
