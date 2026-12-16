using Laudaki.Api.Laudos.Repositories;
using Laudaki.Api.Laudos.Services;
using Microsoft.Extensions.Logging.Abstractions;

namespace Laudaki.Api.Tests;

// Carga repetível dos templates (docs/MODELO_DE_DADOS.md, seção 3.2) contra Postgres real.
public class CargaTemplatesTests(BancoMigradoFixture banco) : IClassFixture<BancoMigradoFixture>, IAsyncLifetime
{
    private const string Template = """
        {
          "identificador": "exame_teste",
          "nome": "Exame de Teste",
          "descricao": "Descrição de teste.",
          "estruturas_anatomicas": [
            { "identificador": "orgao_a", "nome": "Órgão A", "campos": [] }
          ]
        }
        """;

    // O banco é compartilhado entre os testes da classe: cada um parte da tabela vazia.
    public Task InitializeAsync() => banco.ExecutarAsync("TRUNCATE tipos_exame RESTART IDENTITY CASCADE");

    public Task DisposeAsync() => Task.CompletedTask;

    private async Task CarregarAsync(string json)
    {
        await using var contexto = banco.CriarContexto();
        await new CargaTemplates(new TiposExameRepository(contexto), NullLogger<CargaTemplates>.Instance).CarregarAsync(json);
    }

    private Task<List<string[]>> RegistrosAsync() => banco.ConsultarAsync(
        "SELECT identificador, versao, atualizado_em::text, template->'estruturas_anatomicas'->0->>'nome' FROM tipos_exame");

    [Fact]
    public async Task PrimeiraCargaCriaComVersao1()
    {
        await CarregarAsync(Template);

        var registro = Assert.Single(await RegistrosAsync());
        Assert.Equal("exame_teste", registro[0]);
        Assert.Equal("1", registro[1]);
    }

    [Fact]
    public async Task CargaRepetidaSemMudancaNaoAlteraVersaoNemAtualizadoEm()
    {
        await CarregarAsync(Template);
        var antes = Assert.Single(await RegistrosAsync());

        // O jsonb devolve o texto reformatado; a comparação precisa ser pelo conteúdo.
        await CarregarAsync(Template);

        var depois = Assert.Single(await RegistrosAsync());
        Assert.Equal(antes, depois);
    }

    [Fact]
    public async Task CargaComTextoAlteradoAumentaVersao()
    {
        await CarregarAsync(Template);
        var antes = Assert.Single(await RegistrosAsync());

        await CarregarAsync(Template.Replace("Órgão A", "Órgão A alterado"));

        var depois = Assert.Single(await RegistrosAsync());
        Assert.Equal("2", depois[1]);
        Assert.Equal("Órgão A alterado", depois[3]);
        Assert.NotEqual(antes[2], depois[2]);
    }

    [Theory]
    [InlineData("""{ "identificador": "x", """, "JSON malformado")]
    [InlineData("""{ "nome": "N", "descricao": "D", "estruturas_anatomicas": [] }""", "'identificador'")]
    [InlineData("""{ "identificador": "x", "descricao": "D", "estruturas_anatomicas": [] }""", "'nome'")]
    [InlineData("""{ "identificador": "x", "nome": "N", "estruturas_anatomicas": [] }""", "'descricao'")]
    [InlineData("""{ "identificador": "x", "nome": "N", "descricao": "D" }""", "'estruturas_anatomicas'")]
    [InlineData("""{ "identificador": "x", "nome": "N", "descricao": "D", "estruturas_anatomicas": [ { "identificador": "a" } ] }""",
        "estrutura anatômica 1 não tem 'nome'")]
    public async Task TemplateInvalidoFalhaComMensagemClaraESemGravar(string json, string trechoDaMensagem)
    {
        var erro = await Assert.ThrowsAsync<InvalidOperationException>(() => CarregarAsync(json));

        Assert.StartsWith("Template inválido", erro.Message);
        Assert.Contains(trechoDaMensagem, erro.Message);
        Assert.Empty(await RegistrosAsync());
    }
}
