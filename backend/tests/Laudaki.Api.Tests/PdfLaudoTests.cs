using System.Text.Json;
using Laudaki.Api.Laudos.Entities;
using Laudaki.Api.Laudos.Services;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;

namespace Laudaki.Api.Tests;

// O PDF é lido de volta para conferir o texto e a formatação. Todos os dados são fictícios.
public class PdfLaudoTests
{
    private const double Margem = 56.7;
    private const double Largura = 595.3;

    private static object Op(string texto, object? formatos = null) =>
        formatos is null ? new { insert = texto } : new { insert = texto, attributes = formatos };

    private static PdfDocument Gerar(params object[] ops)
    {
        var pdf = new PdfLaudo().Gerar(new Laudo
        {
            Id = 12,
            NomePaciente = "José Fictício da Conceição",
            DataNascimento = new DateOnly(1980, 2, 29),
            DataExame = new DateOnly(2026, 1, 15),
            Preenchimento = "{}",
            Conteudo = JsonSerializer.Serialize(new { ops }),
        });
        Assert.NotNull(pdf);
        return PdfDocument.Open(pdf);
    }

    private static Word Palavra(PdfDocument pdf, string texto) =>
        Assert.Single(pdf.GetPages().SelectMany(p => p.GetWords()), p => p.Text == texto);

    private static string Fonte(PdfDocument pdf, string palavra) => Palavra(pdf, palavra).Letters[0].FontName!;

    private static double Tamanho(PdfDocument pdf, string palavra) => Palavra(pdf, palavra).Letters[0].PointSize;

    [Fact]
    public void CabecalhoTrazNumeroPacienteEDatasEmTodasAsPaginas()
    {
        using var pdf = Gerar([.. Enumerable.Range(0, 80).Select(i => Op($"Linha {i}\n"))]);

        Assert.True(pdf.NumberOfPages > 1);
        Assert.All(pdf.GetPages(), pagina =>
        {
            var texto = string.Join(' ', pagina.GetWords().Select(p => p.Text));
            Assert.Contains("José Fictício da Conceição", texto);
            Assert.Contains("nº: 12", texto);
            Assert.Contains("29/02/1980", texto);
            Assert.Contains("15/01/2026", texto);
        });
        Assert.Contains("79", pdf.GetPage(pdf.NumberOfPages).GetWords().Select(p => p.Text));
    }

    [Fact]
    public void MantemAcentosESimbolosDoTexto()
    {
        const string texto = "ÁÀÂÃÇÉÊÍÓÔÕÚÜ áàâãçéêíóôõúü 4,0 cm² 5 cm³ 37° 3×2 ≥1 ≤2 µm ±";

        using var pdf = Gerar(Op(texto + "\n"));

        Assert.Contains(texto, string.Join(' ', pdf.GetPage(1).GetWords().Select(p => p.Text)));
    }

    [Theory]
    [InlineData("bold", "Lato-Bold")]
    [InlineData("italic", "Lato-Italic")]
    public void NegritoEItalicoValemSoParaOPedacoFormatado(string formato, string fonte)
    {
        using var pdf = Gerar(Op("antes "), Op("formatado", new Dictionary<string, bool> { [formato] = true }),
            Op(" depois\n"));

        Assert.EndsWith(fonte, Fonte(pdf, "formatado"));
        Assert.EndsWith("Lato-Regular", Fonte(pdf, "antes"));
        Assert.EndsWith("Lato-Regular", Fonte(pdf, "depois"));
    }

    [Fact]
    public void FormatosCombinadosSaoMantidos()
    {
        using var pdf = Gerar(Op("combinado", new { bold = true, italic = true, underline = true }), Op("\n"));

        Assert.EndsWith("Lato-BoldItalic", Fonte(pdf, "combinado"));
    }

    [Fact]
    public void SublinhadoDesenhaUmaLinhaSobOPedaco()
    {
        using var comum = Gerar(Op("sublinhado\n"));
        using var pdf = Gerar(Op("sublinhado", new { underline = true }), Op("\n"));

        Assert.Equal(comum.GetPage(1).Paths.Count + 1, pdf.GetPage(1).Paths.Count);
        var palavra = Palavra(pdf, "sublinhado").BoundingBox;
        Assert.Contains(pdf.GetPage(1).Paths, p => p.GetBoundingRectangle() is { } linha
            && linha.Height < 2 && Math.Abs(linha.Left - palavra.Left) < 3 && Math.Abs(linha.Right - palavra.Right) < 3
            && Math.Abs(linha.Bottom - palavra.Bottom) < 5);
    }

    [Fact]
    public void TitulosSaoNegritoEMaioresQueOTexto()
    {
        using var pdf = Gerar(Op("Um"), Op("\n", new { header = 1 }), Op("Dois"), Op("\n", new { header = 2 }),
            Op("Três"), Op("\n", new { header = 3 }), Op("Seis"), Op("\n", new { header = 6 }), Op("comum\n"));

        // O primeiro é o título do exame, em maiúsculas como na tela.
        Assert.All(["UM", "Dois", "Três", "Seis"], t => Assert.EndsWith("Lato-Bold", Fonte(pdf, t)));
        Assert.True(Tamanho(pdf, "UM") > Tamanho(pdf, "Dois"));
        Assert.True(Tamanho(pdf, "Dois") > Tamanho(pdf, "Três"));
        Assert.Equal(Tamanho(pdf, "comum"), Tamanho(pdf, "Seis"));
    }

    [Fact]
    public void ListasTemMarcadorENumeracaoComoNoEditor()
    {
        object Item(string tipo) => Op("\n", new { list = tipo });
        using var pdf = Gerar(Op("a"), Item("ordered"), Op("b"), Item("bullet"), Op("c"), Item("ordered"),
            Op("d"), Item("checked"), Op("e"), Item("unchecked"), Op("fora\n"), Op("f"), Item("ordered"));

        var texto = string.Join(' ', pdf.GetPage(1).GetWords().Select(p => p.Text));
        Assert.EndsWith("1. a • b 2. c [x] d [ ] e fora 1. f", texto);
        Assert.True(Palavra(pdf, "a").BoundingBox.Left > Palavra(pdf, "fora").BoundingBox.Left);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("center")]
    [InlineData("right")]
    public void AlinhamentoPosicionaALinha(string? alinhamento)
    {
        using var pdf = Gerar(Op("alinhado"), alinhamento is null ? Op("\n") : Op("\n", new { align = alinhamento }));

        var palavra = Palavra(pdf, "alinhado").BoundingBox;
        var (obtido, esperado) = alinhamento switch
        {
            "center" => ((palavra.Left + palavra.Right) / 2, Largura / 2),
            "right" => (palavra.Right, Largura - Margem),
            _ => (palavra.Left, Margem),
        };
        Assert.InRange(obtido, esperado - 2, esperado + 2);
    }

    [Fact]
    public void JustificadoEsticaAsLinhasAteAMargem()
    {
        var texto = string.Concat(Enumerable.Repeat("palavras de tamanhos diferentes ", 12)) + "fim";
        // Fim da primeira linha do texto, que começa abaixo do cabeçalho.
        static double FimDaPrimeiraLinha(PdfDocument pdf)
        {
            var palavras = pdf.GetPage(1).GetWords().ToList();
            var primeira = palavras.First(p => p.Text == "palavras").BoundingBox.Bottom;
            return palavras.Where(p => Math.Abs(p.Letters[0].StartBaseLine.Y - primeira) < 6).Max(p => p.BoundingBox.Right);
        }

        using var comum = Gerar(Op(texto + "\n"));
        using var justificado = Gerar(Op(texto), Op("\n", new { align = "justify" }));

        Assert.InRange(FimDaPrimeiraLinha(justificado), Largura - Margem - 2, Largura - Margem + 2);
        Assert.True(FimDaPrimeiraLinha(comum) < Largura - Margem - 2);
    }

    [Fact]
    public void LinhaVaziaOcupaEspaco()
    {
        static double Distancia(PdfDocument pdf) =>
            Palavra(pdf, "acima").BoundingBox.Bottom - Palavra(pdf, "abaixo").BoundingBox.Bottom;
        using var sem = Gerar(Op("acima\nabaixo\n"));
        using var com = Gerar(Op("acima\n\nabaixo\n"));

        Assert.True(Distancia(com) > Distancia(sem) + 10);
    }
}
