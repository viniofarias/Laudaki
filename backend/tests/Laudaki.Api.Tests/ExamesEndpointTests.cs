using System.Text.Json.Nodes;
using Laudaki.Api.Laudos.Repositories;
using Laudaki.Api.Laudos.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace Laudaki.Api.Tests;

public class ExamesEndpointTests(BancoMigradoFixture banco) : IClassFixture<BancoMigradoFixture>, IAsyncLifetime
{
    public Task InitializeAsync() => banco.ExecutarAsync("TRUNCATE tipos_exame RESTART IDENTITY CASCADE");

    public Task DisposeAsync() => Task.CompletedTask;

    // Ambiente fora de Development: a API não aplica migrações nem a carga ao subir,
    // e os erros seguem o tratamento de produção.
    private WebApplicationFactory<Program> CriarApi(ILoggerProvider? logs = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(b => b
            .UseEnvironment("Testing")
            .UseSetting("ConnectionStrings:Laudaki", banco.ConnectionString)
            .UseSetting("Jwt:Chave", TokenDeTeste.Chave)
            .ConfigureLogging(l =>
            {
                if (logs is not null) l.AddProvider(logs);
            }));

    // Grava direto no banco, sem a validação da carga, simulando uma alteração feita por fora.
    private Task InserirTemplateSemNomeAsync() => banco.ExecutarAsync("""
        INSERT INTO tipos_exame (identificador, template, versao, criado_em, atualizado_em)
        VALUES ('exame_corrompido',
                '{"identificador": "exame_corrompido", "descricao": "D", "estruturas_anatomicas": []}',
                1, now(), now())
        """);

    [Fact]
    public async Task ListaExamesOrdenadosPorNomeComEstruturasNaOrdemDoTemplate()
    {
        await using (var contexto = banco.CriarContexto())
        {
            var carga = new CargaTemplates(new TiposExameRepository(contexto), NullLogger<CargaTemplates>.Instance);
            await carga.CarregarAsync("""
                {
                  "identificador": "exame_b", "nome": "Exame B", "descricao": "Segundo.",
                  "opiniao_padrao": "Ignorada pela listagem.",
                  "estruturas_anatomicas": [
                    { "identificador": "zeta", "nome": "Zeta", "campos": [ { "identificador": "c", "tipo_campo": "selecao_unica", "opcoes": {} } ] },
                    { "identificador": "alfa", "nome": "Alfa", "campos": [] }
                  ]
                }
                """);
            await carga.CarregarAsync("""
                { "identificador": "exame_a", "nome": "Exame A", "descricao": "Primeiro.", "estruturas_anatomicas": [] }
                """);
        }

        await using var api = CriarApi();
        var resposta = await api.CriarClienteAutenticado().GetAsync("/exames");

        resposta.EnsureSuccessStatusCode();
        var esperado = JsonNode.Parse("""
            [
              { "identificador": "exame_a", "nome": "Exame A", "descricao": "Primeiro.", "estruturas": [] },
              { "identificador": "exame_b", "nome": "Exame B", "descricao": "Segundo.", "estruturas": [
                  { "identificador": "zeta", "nome": "Zeta" },
                  { "identificador": "alfa", "nome": "Alfa" }
              ] }
            ]
            """);
        var obtido = JsonNode.Parse(await resposta.Content.ReadAsStringAsync());
        Assert.True(JsonNode.DeepEquals(esperado, obtido), obtido?.ToJsonString());
    }

    [Fact]
    public async Task TemplateArmazenadoInvalidoGeraErroQueIndicaTemplateECampo()
    {
        await InserirTemplateSemNomeAsync();
        await using var contexto = banco.CriarContexto();

        var erro = await Assert.ThrowsAsync<InvalidOperationException>(
            () => new ExamesService(new TiposExameRepository(contexto)).ListarAsync());

        Assert.Equal("Template 'exame_corrompido' armazenado está inválido: falta 'nome'.", erro.Message);
    }

    [Fact]
    public async Task ErroInternoVira500EmProblemDetailsSemDetalhesERegistradoNoLog()
    {
        await InserirTemplateSemNomeAsync();
        var logs = new LogsCapturados();
        await using var api = CriarApi(logs);

        var resposta = await api.CriarClienteAutenticado().GetAsync("/exames");

        Assert.Equal(500, (int)resposta.StatusCode);
        Assert.Equal("application/problem+json", resposta.Content.Headers.ContentType?.MediaType);
        var corpo = await resposta.Content.ReadAsStringAsync();
        Assert.Equal(500, JsonNode.Parse(corpo)?["status"]?.GetValue<int>());
        Assert.DoesNotContain("exame_corrompido", corpo);
        Assert.Contains(logs.Erros, e => e.Message.Contains("exame_corrompido"));
    }

    [Fact]
    public async Task DevolveVersaoETemplateCompletoComListasNaOrdemGravada()
    {
        const string template = """
            {
              "identificador": "exame_a", "nome": "Exame A", "descricao": "Primeiro.",
              "opiniao_padrao": "Sem alterações.",
              "estruturas_anatomicas": [
                { "identificador": "zeta", "nome": "Zeta", "campos": [
                  { "identificador": "campo", "tipo_campo": "selecao_unica", "opcoes": [
                    { "identificador": "normal", "constatacoes": { "analise": "Zeta normal.", "opiniao": "" } },
                    { "identificador": "composta", "campos_filhos": [
                      { "identificador": "filho", "tipo_campo": "selecao_unica", "opcoes": [
                        { "identificador": "difusa", "constatacoes": { "analise": "Medindo {{medida}} cm.", "opiniao": "Difusa." } },
                        { "identificador": "a_direita", "constatacoes": { "analise": "À direita.", "opiniao": "Direita." } }
                      ] }
                    ] },
                    { "identificador": "ausente", "constatacoes": { "analise": "Zeta ausente.", "opiniao": "Ausência." } }
                  ] }
                ] },
                { "identificador": "alfa", "nome": "Alfa", "campos": [] }
              ]
            }
            """;
        await using (var contexto = banco.CriarContexto())
        {
            var carga = new CargaTemplates(new TiposExameRepository(contexto), NullLogger<CargaTemplates>.Instance);
            await carga.CarregarAsync(template.Replace("Primeiro.", "Descrição anterior."));
            await carga.CarregarAsync(template);
        }

        await using var api = CriarApi();
        var resposta = await api.CriarClienteAutenticado().GetAsync("/exames/exame_a");

        resposta.EnsureSuccessStatusCode();
        var esperado = new JsonObject { ["versao"] = 2, ["template"] = JsonNode.Parse(template) };
        var obtido = JsonNode.Parse(await resposta.Content.ReadAsStringAsync());
        Assert.True(JsonNode.DeepEquals(esperado, obtido), obtido?.ToJsonString());
    }

    [Fact]
    public async Task ExameInexistenteDevolve404EmProblemDetails()
    {
        await using var api = CriarApi();

        var resposta = await api.CriarClienteAutenticado().GetAsync("/exames/inexistente");

        Assert.Equal(404, (int)resposta.StatusCode);
        Assert.Equal("application/problem+json", resposta.Content.Headers.ContentType?.MediaType);
        var corpo = await resposta.Content.ReadAsStringAsync();
        Assert.Equal(404, JsonNode.Parse(corpo)?["status"]?.GetValue<int>());
    }

    [Fact]
    public async Task BuscarTemplateArmazenadoInvalidoVira500SemDetalhesERegistradoNoLog()
    {
        await InserirTemplateSemNomeAsync();
        var logs = new LogsCapturados();
        await using var api = CriarApi(logs);

        var resposta = await api.CriarClienteAutenticado().GetAsync("/exames/exame_corrompido");

        Assert.Equal(500, (int)resposta.StatusCode);
        Assert.Equal("application/problem+json", resposta.Content.Headers.ContentType?.MediaType);
        Assert.DoesNotContain("exame_corrompido", await resposta.Content.ReadAsStringAsync());
        Assert.Contains(logs.Erros, e => e.Message.Contains("exame_corrompido"));
    }

    // Guarda as exceções registradas em nível de erro, para conferir que o desenvolvedor é notificado.
    private sealed class LogsCapturados : ILoggerProvider, ILogger
    {
        private readonly List<Exception> _erros = [];

        public List<Exception> Erros
        {
            get { lock (_erros) return [.. _erros]; }
        }

        public ILogger CreateLogger(string categoria) => this;

        public void Log<TState>(LogLevel nivel, EventId id, TState estado, Exception? erro,
            Func<TState, Exception?, string> formatar)
        {
            if (nivel >= LogLevel.Error && erro is not null)
            {
                lock (_erros) _erros.Add(erro);
            }
        }

        public bool IsEnabled(LogLevel nivel) => true;

        public IDisposable? BeginScope<TState>(TState estado) where TState : notnull => null;

        public void Dispose() { }
    }
}
