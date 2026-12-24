using System.Globalization;
using Laudaki.Api.Laudos.Entities;
using QuestPDF;
using QuestPDF.Drawing.Exceptions;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace Laudaki.Api.Laudos.Services;

public class PdfLaudo : IPdfLaudo
{
    private const float TamanhoTexto = 11;
    private const string CorTexto = "#1E293B";
    private const string CorRotulo = "#64748B";
    private const string CorFundo = "#F1F5F9";

    static PdfLaudo()
    {
        Settings.License = LicenseType.Community;
        // Só a fonte que acompanha o QuestPDF: o resultado não depende do que há instalado na máquina.
        Settings.UseSystemFonts = false;
    }

    public byte[]? Gerar(Laudo laudo)
    {
        try
        {
            return Desenhar(laudo);
        }
        catch (DocumentDrawingException)
        {
            // Não é repassada: a mensagem dela repete o texto do laudo, que não pode chegar ao log.
            return null;
        }
    }

    private static byte[] Desenhar(Laudo laudo)
    {
        var linhas = LinhasDoLaudo.Ler(laudo.Conteudo);
        return Document.Create(documento => documento.Page(pagina =>
        {
            pagina.Size(PageSizes.A4);
            pagina.Margin(2, Unit.Centimetre);
            pagina.DefaultTextStyle(e => e.FontFamily("Lato").FontSize(TamanhoTexto).FontColor(CorTexto)
                .LineHeight(1.4f));
            pagina.Header().PaddingBottom(20).Element(c => Cabecalho(c, laudo));
            pagina.Content().Column(coluna => Corpo(coluna, linhas));
        })).WithMetadata(new DocumentMetadata { Title = $"Laudo {laudo.Id}", Language = "pt-BR" }).GeneratePdf();
    }

    private static void Cabecalho(IContainer container, Laudo laudo) =>
        container.Background(CorFundo).Padding(12).Column(coluna =>
        {
            coluna.Item().Row(linha =>
            {
                Dado(linha.RelativeItem(), "Paciente", laudo.NomePaciente);
                Dado(linha.ConstantItem(150).AlignRight(), "Laudo nº", laudo.Id.ToString(CultureInfo.InvariantCulture));
            });
            coluna.Item().Row(linha =>
            {
                Dado(linha.RelativeItem(), "Data de nascimento", Data(laudo.DataNascimento));
                Dado(linha.ConstantItem(150).AlignRight(), "Data do exame", Data(laudo.DataExame));
            });
        });

    private static void Dado(IContainer container, string rotulo, string valor) => container.Text(texto =>
    {
        texto.DefaultTextStyle(e => e.FontSize(10));
        texto.Span($"{rotulo}: ").FontColor(CorRotulo);
        texto.Span(valor).Bold();
    });

    private static string Data(DateOnly data) => data.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);

    private static void Corpo(ColumnDescriptor coluna, List<LinhaDoLaudo> linhas)
    {
        var contador = 0;
        for (var i = 0; i < linhas.Count; i++)
        {
            var linha = linhas[i];
            // Como no Quill: marcadores no meio não reiniciam a numeração; uma linha fora de lista, sim.
            contador = linha.Lista switch { null => 0, "ordered" => contador + 1, _ => contador };
            var seguidaDeItem = linha.Lista is not null && i + 1 < linhas.Count && linhas[i + 1].Lista is not null;

            var item = coluna.Item().PaddingBottom(seguidaDeItem ? 2 : 9);
            if (linha.Titulo is not null)
            {
                // O título não fica sozinho no fim da página.
                item = item.PaddingTop(linha.Titulo == 2 && i > 0 ? 14 : 0).EnsureSpace(50);
            }

            // Título do exame, com as maiúsculas e a linha abaixo só visuais, como na tela.
            var tituloDoExame = i == 0 && linha.Titulo == 1;
            if (tituloDoExame)
            {
                item = item.BorderBottom(1.5f).BorderColor(CorTexto).PaddingBottom(10);
            }

            if (Marcador(linha.Lista, contador) is { } marcador)
            {
                item.Row(partes =>
                {
                    partes.AutoItem().MinWidth(22).PaddingRight(4).Text(marcador);
                    Texto(partes.RelativeItem(), linha, maiusculas: false);
                });
            }
            else
            {
                Texto(item, linha, tituloDoExame);
            }
        }
    }

    private static string? Marcador(string? lista, int contador) => lista switch
    {
        null => null,
        "ordered" => $"{contador}.",
        "checked" => "[x]",
        "unchecked" => "[ ]",
        _ => "•",
    };

    private static void Texto(IContainer container, LinhaDoLaudo linha, bool maiusculas) => container.Text(texto =>
    {
        switch (linha.Alinhamento)
        {
            case "center": texto.AlignCenter(); break;
            case "right": texto.AlignRight(); break;
            case "justify": texto.Justify(); break;
        }

        texto.DefaultTextStyle(e => linha.Titulo switch
        {
            null => e,
            1 => e.FontSize(17).Bold(),
            2 => e.FontSize(12).Bold(),
            _ => e.FontSize(TamanhoTexto).Bold(),
        });

        // Sem texto, o espaço mantém a altura da linha vazia.
        if (linha.Pedacos.Count == 0)
        {
            texto.Span(" ");
        }

        foreach (var pedaco in linha.Pedacos)
        {
            var trecho = texto.Span(maiusculas ? pedaco.Texto.ToUpperInvariant() : pedaco.Texto);
            if (pedaco.Negrito)
            {
                trecho.Bold();
            }

            if (pedaco.Italico)
            {
                trecho.Italic();
            }

            if (pedaco.Sublinhado)
            {
                trecho.Underline();
            }
        }
    });
}
