import Quill, { Delta, Parchment } from "quill/core";
import { AlignClass } from "quill/formats/align";
import Bold from "quill/formats/bold";
import Header from "quill/formats/header";
import Italic from "quill/formats/italic";
import List from "quill/formats/list";
import Underline from "quill/formats/underline";
import Clipboard from "quill/modules/clipboard";

const Trecho = new Parchment.Attributor("trecho", "data-trecho", {
  scope: Parchment.Scope.BLOCK,
});

function comTrecho(delta: Delta, trecho: unknown): Delta {
  return new Delta(
    delta.ops.map((op) => {
      const atributos = { ...op.attributes };
      delete atributos.trecho;
      if (trecho) atributos.trecho = trecho;
      return Object.keys(atributos).length > 0
        ? { ...op, attributes: atributos }
        : { insert: op.insert };
    }),
  );
}

// O colado pertence ao trecho da linha de destino. A marca que vier na área de transferência
// é descartada: ela duplicaria um trecho em outro ponto do laudo.
class ClipboardDoLaudo extends Clipboard {
  protected convertHTML(html: string): Delta {
    return comTrecho(super.convertHTML(html), undefined);
  }

  convert(conteudo: { html?: string; text?: string }, formatos: Record<string, unknown> = {}) {
    return comTrecho(super.convert(conteudo, formatos), formatos.trecho);
  }
}

// `quill/core` não traz formato nenhum. Imagem, vídeo, fórmula e link não são registrados,
// então o Quill os descarta também ao colar.
Quill.register(
  {
    "formats/bold": Bold,
    "formats/italic": Italic,
    "formats/underline": Underline,
    "formats/header": Header,
    "formats/list": List,
    "formats/align": AlignClass,
    "formats/trecho": Trecho,
    "modules/clipboard": ClipboardDoLaudo,
  },
  true,
);

export default Quill;
