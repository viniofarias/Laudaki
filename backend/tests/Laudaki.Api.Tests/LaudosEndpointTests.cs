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

// Salvamento de laudos (docs/MODELO_DE_DADOS.md, seções 2.2 e 3.1). Todos os dados são fictícios.
public class LaudosEndpointTests(BancoMigradoFixture banco) : IClassFixture<BancoMigradoFixture>, IAsyncLifetime
{
    private const string NomePaciente = "Paciente Fictício";
    private const string TextoDoLaudo = "Texto fictício do laudo";

    private static readonly Guid Dono = Guid.NewGuid();
    private static readonly Guid OutroUsuario = Guid.NewGuid();

    private readonly LogsCapturados _logs = new();

    public async Task InitializeAsync()
    {
        await banco.ExecutarAsync("TRUNCATE laudos, usuarios, tipos_exame RESTART IDENTITY CASCADE");
        await using var contexto = banco.CriarContexto();
        contexto.Usuarios.AddRange(NovoUsuario(Dono), NovoUsuario(OutroUsuario));
        contexto.TiposExame.AddRange(NovoTipoExame("exame_a", versao: 2), NovoTipoExame("exame_b", versao: 2));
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
        CriadoEm = DateTime.UtcNow,
    };

    private static TipoExame NovoTipoExame(string identificador, int versao) => new()
    {
        Identificador = identificador,
        Template = "{}",
        Versao = versao,
        CriadoEm = DateTime.UtcNow,
        AtualizadoEm = DateTime.UtcNow,
    };

    private WebApplicationFactory<Program> CriarApi() =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(b => b
            .UseEnvironment("Testing")
            .UseSetting("ConnectionStrings:Laudaki", banco.ConnectionString)
            .UseSetting("Jwt:Chave", TokenDeTeste.Chave)
            .ConfigureLogging(l => l.AddProvider(_logs)));

    private static HttpClient Cliente(WebApplicationFactory<Program> api, Guid usuario) =>
        api.CriarClienteAutenticado(TokenDeTeste.Emitir(usuario: usuario));

    private static JsonObject Dados() => JsonNode.Parse($$"""
        {
          "tipoExame": "exame_a",
          "versaoTemplate": 1,
          "nomePaciente": "  {{NomePaciente}} ",
          "dataNascimento": "1980-02-29",
          "dataExame": "2026-01-15",
          "preenchimento": {
            "figado": {
              "parenquima": { "opcoes": { "identificador": "esteatose" }, "placeholders": [] },
              "cistos": { "placeholders": [{ "dimensao": "6,0", "tipo": ["a", "b"] }] }
            }
          },
          "conteudo": { "ops": [
            { "insert": "Exame A" },
            { "insert": "\n", "attributes": { "header": 1, "align": "center" } },
            { "insert": "{{TextoDoLaudo}} com {dimensao} cm", "attributes": { "bold": true, "italic": true, "underline": true } },
            { "insert": "\n", "attributes": { "trecho": "analise:figado", "list": "ordered" } },
            { "insert": "Normal." },
            { "insert": "\n", "attributes": { "trecho": "opiniao_padrao" } }
          ] }
        }
        """)!.AsObject();

    private static async Task<long> NumeroAsync(HttpResponseMessage resposta) =>
        JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!["numero"]!.GetValue<long>();

    private static async Task<long> CriarLaudoAsync(HttpClient cliente)
    {
        var resposta = await cliente.PostAsJsonAsync("/laudos", Dados());
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return await NumeroAsync(resposta);
    }

    private async Task<Laudo> LaudoUnicoAsync()
    {
        await using var contexto = banco.CriarContexto();
        return Assert.Single(contexto.Laudos.ToList());
    }

    private static void AssertJson(JsonNode? esperado, string obtido) =>
        Assert.True(JsonNode.DeepEquals(esperado, JsonNode.Parse(obtido)), obtido);

    [Fact]
    public async Task CriaLaudoComOsDadosEnviadosEODonoDoToken()
    {
        await using var api = CriarApi();
        var dados = Dados();
        // Um dono enviado no corpo não pode ter efeito.
        dados["usuarioId"] = OutroUsuario.ToString();

        var resposta = await Cliente(api, Dono).PostAsJsonAsync("/laudos", dados);

        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        var laudo = await LaudoUnicoAsync();
        Assert.Equal(laudo.Id, await NumeroAsync(resposta));
        Assert.Equal(Dono, laudo.UsuarioId);
        Assert.Equal(1, laudo.VersaoTemplate);
        Assert.Equal(NomePaciente, laudo.NomePaciente);
        Assert.Equal(new DateOnly(1980, 2, 29), laudo.DataNascimento);
        Assert.Equal(new DateOnly(2026, 1, 15), laudo.DataExame);
        AssertJson(dados["preenchimento"], laudo.Preenchimento);
        AssertJson(dados["conteudo"], laudo.Conteudo);
        Assert.Equal(laudo.CriadoEm, laudo.AtualizadoEm);
    }

    [Fact]
    public async Task AtualizaOMesmoLaudoSemDuplicar()
    {
        await using var api = CriarApi();
        var cliente = Cliente(api, Dono);
        var numero = await CriarLaudoAsync(cliente);
        var criado = await LaudoUnicoAsync();
        var dados = Dados();
        dados["nomePaciente"] = "Outro Nome";
        dados["dataExame"] = "2026-01-16";
        dados["preenchimento"] = new JsonObject();
        dados["conteudo"] = JsonNode.Parse("""{ "ops": [{ "insert": "Novo texto\n" }] }""");

        var resposta = await cliente.PutAsJsonAsync($"/laudos/{numero}", dados);

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        Assert.Equal(numero, await NumeroAsync(resposta));
        var laudo = await LaudoUnicoAsync();
        Assert.Equal(numero, laudo.Id);
        Assert.Equal("Outro Nome", laudo.NomePaciente);
        Assert.Equal(new DateOnly(2026, 1, 16), laudo.DataExame);
        AssertJson(dados["preenchimento"], laudo.Preenchimento);
        AssertJson(dados["conteudo"], laudo.Conteudo);
        Assert.Equal(criado.CriadoEm, laudo.CriadoEm);
        Assert.True(laudo.AtualizadoEm > criado.AtualizadoEm);
    }

    [Fact]
    public async Task SemTokenDevolve401()
    {
        await using var api = CriarApi();
        var cliente = api.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await cliente.PostAsJsonAsync("/laudos", Dados())).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await cliente.PutAsJsonAsync("/laudos/1", Dados())).StatusCode);
        Assert.Empty(await banco.ConsultarAsync("SELECT id FROM laudos"));
    }

    [Fact]
    public async Task LaudoDeOutroUsuarioDevolve404ComoUmInexistenteEFicaIntacto()
    {
        await using var api = CriarApi();
        var numero = await CriarLaudoAsync(Cliente(api, Dono));
        var intruso = Cliente(api, OutroUsuario);
        var dados = Dados();
        dados["nomePaciente"] = "Alterado";

        var alheio = await intruso.PutAsJsonAsync($"/laudos/{numero}", dados);
        var inexistente = await intruso.PutAsJsonAsync($"/laudos/{numero + 1}", dados);

        Assert.Equal(HttpStatusCode.NotFound, alheio.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, inexistente.StatusCode);
        Assert.Equal(NomePaciente, (await LaudoUnicoAsync()).NomePaciente);
    }

    [Fact]
    public async Task ConsultaOProprioLaudoComoFoiSalvo()
    {
        await using var api = CriarApi();
        var cliente = Cliente(api, Dono);
        var numero = await CriarLaudoAsync(cliente);

        var resposta = await cliente.GetAsync($"/laudos/{numero}");

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var esperado = Dados();
        esperado["numero"] = numero;
        esperado["nomePaciente"] = NomePaciente;
        esperado["exportado"] = false;
        var obtido = JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!.AsObject();
        var atualizadoEm = obtido["atualizadoEm"]!.GetValue<DateTimeOffset>();
        Assert.Equal((await LaudoUnicoAsync()).AtualizadoEm, atualizadoEm.UtcDateTime);
        obtido.Remove("atualizadoEm");
        AssertJson(esperado, obtido.ToJsonString());
        Assert.DoesNotContain(_logs.Mensagens, m => m.Contains(NomePaciente) || m.Contains(TextoDoLaudo));
    }

    [Fact]
    public async Task ConsultaDeLaudoAlheioDevolve404ComoADeUmInexistente()
    {
        await using var api = CriarApi();
        var numero = await CriarLaudoAsync(Cliente(api, Dono));
        var intruso = Cliente(api, OutroUsuario);

        var alheio = await intruso.GetAsync($"/laudos/{numero}");
        var inexistente = await intruso.GetAsync($"/laudos/{numero + 1}");

        Assert.Equal(HttpStatusCode.NotFound, alheio.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, inexistente.StatusCode);
        Assert.DoesNotContain(NomePaciente, await alheio.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task ConsultaSemTokenDevolve401()
    {
        await using var api = CriarApi();
        var numero = await CriarLaudoAsync(Cliente(api, Dono));

        var resposta = await api.CreateClient().GetAsync($"/laudos/{numero}");

        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
    }

    [Theory]
    [InlineData("tipoExame", "null")]
    [InlineData("tipoExame", "\"exame_inexistente\"")]
    [InlineData("versaoTemplate", "null")]
    [InlineData("versaoTemplate", "0")]
    [InlineData("versaoTemplate", "3")]
    [InlineData("nomePaciente", "null")]
    [InlineData("nomePaciente", "\"   \"")]
    [InlineData("nomePaciente", "\"a\\u0000b\"")]
    [InlineData("dataNascimento", "null")]
    [InlineData("dataNascimento", "\"2026-01-16\"")]
    [InlineData("dataExame", "null")]
    [InlineData("preenchimento", "null")]
    [InlineData("preenchimento", "[]")]
    [InlineData("preenchimento", """{ "figado": { "cistos": { "outro": 1 } } }""")]
    [InlineData("conteudo", "null")]
    [InlineData("conteudo", "{}")]
    [InlineData("conteudo", """{ "ops": [{ "insert": { "image": "x" } }] }""")]
    [InlineData("conteudo", """{ "ops": [{ "delete": 1 }] }""")]
    [InlineData("conteudo", """{ "ops": [{ "insert": "a", "attributes": { "link": "http://exemplo.com" } }] }""")]
    [InlineData("conteudo", """{ "ops": [{ "insert": "a", "attributes": { "bold": "<b>" } }] }""")]
    [InlineData("conteudo", """{ "ops": [{ "insert": "a", "attributes": { "header": 7 } }] }""")]
    [InlineData("conteudo", """{ "ops": [{ "insert": "a", "attributes": { "trecho": "x\"y" } }] }""")]
    [InlineData("conteudo", """{ "ops": [{ "insert": "a\u0000" }] }""")]
    [InlineData("conteudo", """{ "ops": [{ "insert": "a\ud800" }] }""")]
    public async Task DadoInvalidoDevolve400ApontandoOCampoSemGravar(string campo, string valor)
    {
        await using var api = CriarApi();
        // Montado como texto: o valor chega à API exatamente como escrito no caso.
        var dados = Dados();
        dados[campo] = "@valor@";
        var corpo = dados.ToJsonString().Replace("\"@valor@\"", valor);

        var resposta = await Cliente(api, Dono).PostAsync(
            "/laudos", new StringContent(corpo, Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        var erros = JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!["errors"]!.AsObject();
        Assert.Equal([campo], erros.Select(e => e.Key));
        Assert.Empty(await banco.ConsultarAsync("SELECT id FROM laudos"));
    }

    [Theory]
    [InlineData("nomePaciente", 200)]
    [InlineData("conteudo", 200_000)]
    [InlineData("preenchimento", 100_000)]
    public async Task RecusaCampoAcimaDoTamanhoMaximo(string campo, int limite)
    {
        await using var api = CriarApi();
        var texto = new string('a', limite + 1);
        var dados = Dados();
        dados[campo] = campo switch
        {
            "conteudo" => new JsonObject { ["ops"] = new JsonArray(new JsonObject { ["insert"] = texto }) },
            "preenchimento" => new JsonObject { [texto] = new JsonObject() },
            _ => texto,
        };

        var resposta = await Cliente(api, Dono).PostAsJsonAsync("/laudos", dados);

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
    }

    [Theory]
    [InlineData("nomePaciente", "")]
    [InlineData("tipoExame", "exame_b")]
    [InlineData("versaoTemplate", 2)]
    public async Task AtualizacaoInvalidaDevolve400EMantemOLaudo(string campo, object valor)
    {
        await using var api = CriarApi();
        var cliente = Cliente(api, Dono);
        var numero = await CriarLaudoAsync(cliente);
        var dados = Dados();
        dados["dataExame"] = "2026-01-20";
        dados[campo] = JsonValue.Create(valor);

        var resposta = await cliente.PutAsJsonAsync($"/laudos/{numero}", dados);

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        Assert.Equal(new DateOnly(2026, 1, 15), (await LaudoUnicoAsync()).DataExame);
    }

    [Fact]
    public async Task DadosDoPacienteETextoDoLaudoNaoAparecemEmLogsNemEmErros()
    {
        await using var api = CriarApi();
        var cliente = Cliente(api, Dono);
        await CriarLaudoAsync(cliente);
        var invalido = Dados();
        invalido["dataNascimento"] = "data-invalida";
        var recusada = await cliente.PostAsJsonAsync("/laudos", invalido);
        // Usuário fora do banco: a gravação falha na chave estrangeira, já com os dados no comando.
        var falha = await Cliente(api, Guid.NewGuid()).PostAsJsonAsync("/laudos", Dados());

        Assert.Equal(HttpStatusCode.BadRequest, recusada.StatusCode);
        Assert.Equal(HttpStatusCode.InternalServerError, falha.StatusCode);
        var tudo = string.Join('\n', [
            .. _logs.Mensagens,
            await recusada.Content.ReadAsStringAsync(),
            await falha.Content.ReadAsStringAsync(),
        ]);
        // Prova que a captura funciona: a falha de gravação foi registrada.
        Assert.Contains("FK_laudos_usuarios_usuario_id", tudo);
        foreach (var dado in new[] { NomePaciente, TextoDoLaudo, "data-invalida", "1980", "29/02" })
        {
            Assert.DoesNotContain(dado, tudo);
        }
    }
}
