using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json.Nodes;
using Laudaki.Api.Acesso.Entities;
using Laudaki.Api.Laudos.Entities;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Logging;

namespace Laudaki.Api.Tests;

// Lista e busca de laudos (docs/MODELO_DE_DADOS.md, seções 3.1 e 3.4). Todos os dados são fictícios.
public class BuscaLaudosTests(BancoMigradoFixture banco) : IClassFixture<BancoMigradoFixture>, IAsyncLifetime
{
    private static readonly Guid Dono = Guid.NewGuid();
    private static readonly Guid OutroUsuario = Guid.NewGuid();
    private static readonly DateTime Base = new(2026, 1, 15, 12, 0, 0, DateTimeKind.Utc);

    private readonly LogsCapturados _logs = new();

    public async Task InitializeAsync()
    {
        await banco.ExecutarAsync("TRUNCATE laudos, usuarios, tipos_exame RESTART IDENTITY CASCADE");
        await using var contexto = banco.CriarContexto();
        contexto.Usuarios.AddRange(NovoUsuario(Dono), NovoUsuario(OutroUsuario));
        contexto.TiposExame.Add(new TipoExame
        {
            Identificador = "exame_a",
            Template = """
                {"identificador":"exame_a","nome":"Exame Á","descricao":"","estruturas_anatomicas":[]}
                """,
            Versao = 1,
            CriadoEm = Base,
            AtualizadoEm = Base,
        });
        await contexto.SaveChangesAsync();
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private static Usuario NovoUsuario(Guid id) => new()
    {
        Id = id,
        Email = $"{id}@exemplo.com",
        SenhaHash = "",
        Nome = "Médico Teste",
        Ativo = true,
        CriadoEm = Base,
    };

    private static Laudo NovoLaudo(string nome = "Paciente Fictício", Guid? usuario = null,
        string nascimento = "1980-02-29", string exame = "2026-01-15", int minutos = 0) => new()
        {
            TipoExameId = 1,
            VersaoTemplate = 1,
            UsuarioId = usuario ?? Dono,
            NomePaciente = nome,
            DataNascimento = DateOnly.Parse(nascimento),
            DataExame = DateOnly.Parse(exame),
            Preenchimento = """{"figado":{}}""",
            Conteudo = """{"ops":[{"insert":"Texto fictício\n"}]}""",
            CriadoEm = Base,
            AtualizadoEm = Base.AddMinutes(minutos),
        };

    // Um por vez: os números seguem a ordem dos argumentos, a partir de 1.
    private async Task GravarAsync(params Laudo[] laudos)
    {
        await using var contexto = banco.CriarContexto();
        foreach (var laudo in laudos)
        {
            contexto.Laudos.Add(laudo);
            await contexto.SaveChangesAsync();
        }
    }

    private WebApplicationFactory<Program> CriarApi() =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(b => b
            .UseEnvironment("Testing")
            .UseSetting("ConnectionStrings:Laudaki", banco.ConnectionString)
            .UseSetting("Jwt:Chave", TokenDeTeste.Chave)
            .ConfigureLogging(l => l.AddProvider(_logs)));

    private static HttpClient Cliente(WebApplicationFactory<Program> api, Guid? usuario = null) =>
        api.CriarClienteAutenticado(TokenDeTeste.Emitir(usuario: usuario ?? Dono));

    private static async Task<JsonNode> BuscarAsync(HttpClient cliente, object filtros)
    {
        var resposta = await cliente.PostAsJsonAsync("/laudos/busca", filtros);
        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        return JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!;
    }

    private static long[] Numeros(JsonNode pagina) =>
        [.. pagina["laudos"]!.AsArray().Select(l => l!["numero"]!.GetValue<long>())];

    [Fact]
    public async Task DevolveSoOsLaudosDoUsuarioDoToken()
    {
        await GravarAsync(NovoLaudo(), NovoLaudo(usuario: OutroUsuario));
        await using var api = CriarApi();

        var todos = await BuscarAsync(Cliente(api), new { });
        var alheio = await BuscarAsync(Cliente(api), new { numero = 2, usuarioId = OutroUsuario });

        Assert.Equal([1], Numeros(todos));
        Assert.Equal(1, todos["total"]!.GetValue<int>());
        Assert.Empty(Numeros(alheio));
        Assert.Equal(0, alheio["total"]!.GetValue<int>());
        Assert.Equal(0, alheio["totalPaginas"]!.GetValue<int>());
    }

    [Fact]
    public async Task DevolveSoOsDadosDaListaComONomeDoExame()
    {
        await GravarAsync(NovoLaudo(minutos: 5));
        await using var api = CriarApi();

        var laudo = Assert.Single((await BuscarAsync(Cliente(api), new { }))["laudos"]!.AsArray())!;

        var esperado = JsonNode.Parse("""
            {
              "numero": 1, "nomePaciente": "Paciente Fictício", "dataNascimento": "1980-02-29",
              "dataExame": "2026-01-15", "tipoExame": "Exame Á", "atualizadoEm": "2026-01-15T12:05:00Z",
              "exportado": false
            }
            """);
        Assert.True(JsonNode.DeepEquals(esperado, laudo), laudo.ToJsonString());
    }

    [Fact]
    public async Task OrdenaPelaUltimaAlteracaoEDesempataPeloNumero()
    {
        await GravarAsync(NovoLaudo(minutos: 9), NovoLaudo(minutos: 1), NovoLaudo(minutos: 5), NovoLaudo(minutos: 5));
        await using var api = CriarApi();

        var pagina = await BuscarAsync(Cliente(api), new { });

        Assert.Equal([1, 4, 3, 2], Numeros(pagina));
    }

    [Fact]
    public async Task PaginaDe20Em20SemRepetirNemPularTambemComFiltro()
    {
        // Todos alterados no mesmo instante: sem desempate, um laudo poderia se repetir entre páginas.
        await GravarAsync([
            .. Enumerable.Range(0, 41).Select(_ => NovoLaudo("Ana Teste")),
            NovoLaudo("Bruno Teste"),
        ]);
        await using var api = CriarApi();
        var cliente = Cliente(api);

        var paginas = new List<JsonNode>();
        foreach (var pagina in new[] { 1, 2, 3, 4 })
        {
            paginas.Add(await BuscarAsync(cliente, new { pagina, nomePaciente = "ana" }));
        }

        Assert.Equal([20, 20, 1, 0], paginas.Select(p => Numeros(p).Length));
        Assert.Equal(Enumerable.Range(1, 41).Reverse().Select(n => (long)n), paginas.SelectMany(Numeros));
        Assert.All(paginas, p => Assert.Equal(41, p["total"]!.GetValue<int>()));
        Assert.All(paginas, p => Assert.Equal(3, p["totalPaginas"]!.GetValue<int>()));
        Assert.Equal(42, (await BuscarAsync(cliente, new { }))["total"]!.GetValue<int>());
    }

    [Theory]
    [InlineData("""{ "numero": 2 }""", new long[] { 2 })]
    [InlineData("""{ "dataNascimento": "1980-01-01" }""", new long[] { 3, 1 })]
    [InlineData("""{ "dataExame": "2026-02-02" }""", new long[] { 3, 2 })]
    [InlineData("""{ "nomePaciente": "teste" }""", new long[] { 3, 2, 1 })]
    [InlineData("""{ "nomePaciente": "   " }""", new long[] { 3, 2, 1 })]
    [InlineData("""{ "dataNascimento": "1980-01-01", "dataExame": "2026-02-02" }""", new long[] { 3 })]
    [InlineData("""
        { "numero": 3, "nomePaciente": "carla", "dataNascimento": "1980-01-01", "dataExame": "2026-02-02" }
        """, new long[] { 3 })]
    [InlineData("""{ "numero": 1, "nomePaciente": "carla" }""", new long[0])]
    public async Task FiltraPorCadaCampoEPelaCombinacao(string filtros, long[] esperados)
    {
        await GravarAsync(
            NovoLaudo("Ana Teste", nascimento: "1980-01-01", exame: "2026-01-01"),
            NovoLaudo("Bruno Teste", nascimento: "1990-01-01", exame: "2026-02-02"),
            NovoLaudo("Carla Teste", nascimento: "1980-01-01", exame: "2026-02-02"));
        await using var api = CriarApi();

        Assert.Equal(esperados, Numeros(await BuscarAsync(Cliente(api), JsonNode.Parse(filtros)!)));
    }

    [Theory]
    [InlineData("conceicao", new long[] { 2, 1 })]
    [InlineData("CONCEIÇÃO", new long[] { 2, 1 })]
    [InlineData(" ceição ", new long[] { 2, 1 })]
    [InlineData("%", new long[] { 3 })]
    [InlineData("_", new long[] { 4 })]
    [InlineData("a%z", new long[0])]
    // O unaccent converte a forma larga (U+FF05) em %.
    [InlineData("％", new long[] { 3 })]
    [InlineData("\\", new long[] { 5 })]
    [InlineData("' OR 1=1 --", new long[0])]
    public async Task BuscaTrechoDoNomeSemAcentosNemMaiusculasETrataOTextoComoTexto(string nome, long[] esperados)
    {
        await GravarAsync(NovoLaudo("Maria da Conceição"), NovoLaudo("MARIA CONCEICAO"), NovoLaudo("Ab%cz"),
            NovoLaudo("Ab_cz"), NovoLaudo("Ab\\cz"));
        await using var api = CriarApi();

        Assert.Equal(esperados, Numeros(await BuscarAsync(Cliente(api), new { nomePaciente = nome })));
    }

    [Fact]
    public async Task SemTokenDevolve401()
    {
        await using var api = CriarApi();

        var resposta = await api.CreateClient().PostAsJsonAsync("/laudos/busca", new { });

        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
    }

    [Theory]
    [InlineData("pagina", "0")]
    [InlineData("pagina", "-1")]
    [InlineData("pagina", "2147483647")]
    [InlineData("pagina", "\"a\"")]
    [InlineData("numero", "0")]
    [InlineData("numero", "1.5")]
    [InlineData("numero", "\"a\"")]
    [InlineData("numero", "99999999999999999999")]
    [InlineData("nomePaciente", "\"a\\u0000b\"")]
    [InlineData("nomePaciente", "\"a\\ud800\"")]
    [InlineData("nomePaciente", "1")]
    [InlineData("dataNascimento", "\"2026-02-30\"")]
    [InlineData("dataNascimento", "\"15/01/2026\"")]
    [InlineData("dataExame", "\"\"")]
    public async Task ValorInvalidoDevolve400(string campo, string valor)
    {
        await using var api = CriarApi();

        var resposta = await Cliente(api).PostAsync("/laudos/busca",
            new StringContent($$"""{ "{{campo}}": {{valor}} }""", Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.NotNull(JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!["errors"]);
    }

    [Theory]
    [InlineData(200, HttpStatusCode.OK)]
    [InlineData(201, HttpStatusCode.BadRequest)]
    public async Task LimitaOTamanhoDoNome(int tamanho, HttpStatusCode esperado)
    {
        await using var api = CriarApi();

        var resposta = await Cliente(api).PostAsJsonAsync(
            "/laudos/busca", new { nomePaciente = new string('a', tamanho) });

        Assert.Equal(esperado, resposta.StatusCode);
    }

    [Fact]
    public async Task FiltrosEDadosDoPacienteNaoAparecemEmLogsNemEmErros()
    {
        await GravarAsync(NovoLaudo("Nome Sigiloso"));
        await using var api = CriarApi();
        var cliente = Cliente(api);

        await BuscarAsync(cliente, new { nomePaciente = "Sigiloso", dataNascimento = "1980-02-29" });
        var recusada = await cliente.PostAsJsonAsync(
            "/laudos/busca", new { nomePaciente = "Sigiloso", dataNascimento = "data-invalida" });

        Assert.Equal(HttpStatusCode.BadRequest, recusada.StatusCode);
        var tudo = string.Join('\n', [.. _logs.Mensagens, await recusada.Content.ReadAsStringAsync()]);
        // Prova que a captura funciona e confere a consulta: sem LIKE e sem as colunas pesadas.
        Assert.Contains("strpos(lower(unaccent(l.nome_paciente))", tudo);
        Assert.DoesNotContain("l.conteudo", tudo);
        Assert.DoesNotContain("l.preenchimento", tudo);
        foreach (var dado in new[] { "Sigiloso", "data-invalida", "1980", "29/02" })
        {
            Assert.DoesNotContain(dado, tudo);
        }
    }
}
