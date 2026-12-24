using System.Text.Json;
using System.Text.RegularExpressions;

namespace Laudaki.Api.Laudos.Services;

public record PedacoDeTexto(string Texto, bool Negrito, bool Italico, bool Sublinhado);

// Título de 1 a 6; lista e alinhamento com os nomes do Quill. Nulo é a ausência do formato.
public record LinhaDoLaudo(IReadOnlyList<PedacoDeTexto> Pedacos, int? Titulo, string? Lista, string? Alinhamento)
{
    public string Texto => string.Concat(Pedacos.Select(p => p.Texto));
}

// Lê o conteúdo já validado (ValidacaoLaudo) no formato Delta do Quill.
public static partial class LinhasDoLaudo
{
    public static List<LinhaDoLaudo> Ler(string conteudo)
    {
        using var json = JsonDocument.Parse(conteudo);
        var linhas = new List<LinhaDoLaudo>();
        var pedacos = new List<PedacoDeTexto>();
        foreach (var operacao in json.RootElement.GetProperty("ops").EnumerateArray())
        {
            JsonElement? formatos = operacao.TryGetProperty("attributes", out var atributos) ? atributos : null;
            var partes = operacao.GetProperty("insert").GetString()!.Split('\n');
            for (var i = 0; i < partes.Length; i++)
            {
                // Os formatos de linha ficam na quebra que a encerra.
                if (i > 0)
                {
                    linhas.Add(NovaLinha(pedacos, formatos));
                    pedacos = [];
                }

                if (partes[i] != "")
                {
                    pedacos.Add(new PedacoDeTexto(partes[i], Formato(formatos, "bold") is not null,
                        Formato(formatos, "italic") is not null, Formato(formatos, "underline") is not null));
                }
            }
        }

        // O Quill sempre encerra o texto com uma quebra, mas a API aceita conteúdo sem ela.
        if (pedacos.Count > 0)
        {
            linhas.Add(NovaLinha(pedacos, null));
        }

        return linhas;
    }

    // Procura na linha já unida: a formatação pode dividir a marcação em mais de um pedaço.
    public static bool TemMarcacaoPendente(string conteudo) => Ler(conteudo).Any(l => Marcacao().IsMatch(l.Texto));

    private static LinhaDoLaudo NovaLinha(List<PedacoDeTexto> pedacos, JsonElement? formatos) =>
        new(pedacos, Formato(formatos, "header")?.GetInt32(), Formato(formatos, "list")?.GetString(),
            Formato(formatos, "align")?.GetString());

    private static JsonElement? Formato(JsonElement? formatos, string nome) =>
        formatos is { } f && f.TryGetProperty(nome, out var valor) ? valor : null;

    // Mesma marcação do motor (frontend/src/motor/placeholders.ts).
    [GeneratedRegex(@"\{[^{}]+\}")]
    private static partial Regex Marcacao();
}
