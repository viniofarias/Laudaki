using System.Text.Json.Nodes;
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

    // Como chaves de objeto, o jsonb reordenaria estas opções: "cisto" antes de "normal" e "true" antes de "false".
    private const string TemplateComOpcoes = """
        {
          "identificador": "exame_opcoes",
          "nome": "Exame com Opções",
          "descricao": "Descrição de teste.",
          "estruturas_anatomicas": [
            {
              "identificador": "orgao_a",
              "nome": "Órgão A",
              "campos": [
                {
                  "identificador": "aspecto",
                  "tipo_campo": "selecao_unica",
                  "opcoes": [
                    { "identificador": "normal", "constatacoes": { "analise": "Normal.", "opiniao": "" } },
                    {
                      "identificador": "cisto",
                      "campos_filhos": [
                        {
                          "identificador": "septado",
                          "tipo_campo": "selecao_unica",
                          "opcoes": [
                            { "identificador": "false", "constatacoes": { "analise": "", "opiniao": "" } },
                            { "identificador": "true", "constatacoes": { "analise": "Septado.", "opiniao": "" } }
                          ]
                        }
                      ]
                    }
                  ]
                }
              ]
            }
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

    // Lê em outro contexto, para que o template venha do banco e não da memória do EF.
    private async Task<(int Versao, JsonArray Opcoes)> LerOpcoesAsync()
    {
        await using var contexto = banco.CriarContexto();
        var tipoExame = await new TiposExameRepository(contexto).BuscarPorIdentificadorAsync("exame_opcoes");
        Assert.NotNull(tipoExame);
        return (tipoExame.Versao, OpcoesDoCampo(JsonNode.Parse(tipoExame.Template)!));
    }

    private static JsonArray OpcoesDoCampo(JsonNode template) =>
        template["estruturas_anatomicas"]![0]!["campos"]![0]!["opcoes"]!.AsArray();

    private static string[] Identificadores(JsonArray opcoes) =>
        [.. opcoes.Select(o => o!["identificador"]!.GetValue<string>())];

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

    [Fact]
    public async Task OrdemDasOpcoesSeMantemDepoisDeGravarELer()
    {
        await CarregarAsync(TemplateComOpcoes);

        var (_, opcoes) = await LerOpcoesAsync();
        Assert.Equal(["normal", "cisto"], Identificadores(opcoes));
        var opcoesDoFilho = opcoes[1]!["campos_filhos"]![0]!["opcoes"]!.AsArray();
        Assert.Equal(["false", "true"], Identificadores(opcoesDoFilho));
    }

    [Fact]
    public async Task ReordenarOpcoesAumentaVersao()
    {
        await CarregarAsync(TemplateComOpcoes);

        var reordenado = JsonNode.Parse(TemplateComOpcoes)!;
        var opcoes = OpcoesDoCampo(reordenado);
        var primeira = opcoes[0];
        opcoes.RemoveAt(0);
        opcoes.Add(primeira);
        await CarregarAsync(reordenado.ToJsonString());

        var (versao, gravadas) = await LerOpcoesAsync();
        Assert.Equal(2, versao);
        Assert.Equal(["cisto", "normal"], Identificadores(gravadas));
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
