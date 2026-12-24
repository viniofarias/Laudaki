using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Laudaki.Api.Acesso.Entities;
using Laudaki.Api.Laudos.Entities;
using Laudaki.Api.Laudos.Repositories;
using Laudaki.Api.Laudos.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using UglyToad.PdfPig;

namespace Laudaki.Api.Tests;

// Exportação de laudos (docs/MODELO_DE_DADOS.md, seção 3.1). Todos os dados são fictícios.
public class ExportacaoLaudosTests(BancoMigradoFixture banco) : IClassFixture<BancoMigradoFixture>, IAsyncLifetime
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
        // Versão 2: os laudos dos testes, feitos com a 1, são de template desatualizado.
        contexto.TiposExame.Add(new TipoExame
        {
            Identificador = "exame_a",
            Template = """{"identificador":"exame_a","nome":"Exame A","descricao":"","estruturas_anatomicas":[]}""",
            Versao = 2,
            CriadoEm = DateTime.UtcNow,
            AtualizadoEm = DateTime.UtcNow,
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
        CriadoEm = DateTime.UtcNow,
    };

    private WebApplicationFactory<Program> CriarApi(IPdfLaudo? pdf = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(b => b
            .UseEnvironment("Testing")
            .UseSetting("ConnectionStrings:Laudaki", banco.ConnectionString)
            .UseSetting("Jwt:Chave", TokenDeTeste.Chave)
            .ConfigureLogging(l => l.AddProvider(_logs))
            .ConfigureTestServices(s =>
            {
                if (pdf is not null)
                {
                    s.AddSingleton(pdf);
                }
            }));

    private static HttpClient Cliente(WebApplicationFactory<Program> api, Guid? usuario = null) =>
        api.CriarClienteAutenticado(TokenDeTeste.Emitir(usuario: usuario ?? Dono));

    private static JsonObject Dados(string texto = TextoDoLaudo) => new()
    {
        ["tipoExame"] = "exame_a",
        ["versaoTemplate"] = 1,
        ["nomePaciente"] = NomePaciente,
        ["dataNascimento"] = "1980-02-29",
        ["dataExame"] = "2026-01-15",
        ["preenchimento"] = new JsonObject(),
        ["conteudo"] = new JsonObject { ["ops"] = new JsonArray(new JsonObject { ["insert"] = $"{texto}\n" }) },
    };

    private static async Task<long> CriarLaudoAsync(HttpClient cliente)
    {
        var resposta = await cliente.PostAsJsonAsync("/laudos", Dados("Rascunho com {dimensao}"));
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        return JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!["numero"]!.GetValue<long>();
    }

    private static Task<HttpResponseMessage> ExportarAsync(HttpClient cliente, long numero, JsonObject? dados = null) =>
        cliente.PostAsJsonAsync($"/laudos/{numero}/exportacao", dados ?? Dados());

    private async Task<Laudo> LaudoUnicoAsync()
    {
        await using var contexto = banco.CriarContexto();
        return Assert.Single(contexto.Laudos.ToList());
    }

    private async Task AssertRascunhoIntactoAsync()
    {
        var laudo = await LaudoUnicoAsync();
        Assert.Null(laudo.ExportadoEm);
        Assert.Contains("Rascunho", laudo.Conteudo);
    }

    [Fact]
    public async Task ExportarSalvaOsDadosERegistraADataMesmoComTemplateDesatualizado()
    {
        await using var api = CriarApi();
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);
        var antes = DateTime.UtcNow.AddSeconds(-1);

        var resposta = await ExportarAsync(cliente, numero);

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var laudo = await LaudoUnicoAsync();
        Assert.InRange(laudo.ExportadoEm!.Value, antes, DateTime.UtcNow.AddSeconds(1));
        Assert.Equal(laudo.ExportadoEm, laudo.AtualizadoEm);
        Assert.Contains(TextoDoLaudo, laudo.Conteudo);

        var consultado = JsonNode.Parse(await cliente.GetStringAsync($"/laudos/{numero}"))!;
        Assert.True(consultado["exportado"]!.GetValue<bool>());
        var busca = await cliente.PostAsJsonAsync("/laudos/busca", new { });
        var listado = JsonNode.Parse(await busca.Content.ReadAsStringAsync())!["laudos"]![0]!;
        Assert.True(listado["exportado"]!.GetValue<bool>());
    }

    [Fact]
    public async Task LaudoExportadoRecusaAlteracaoENovaExportacao()
    {
        await using var api = CriarApi();
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);
        await ExportarAsync(cliente, numero);
        var exportado = await LaudoUnicoAsync();

        var alteracao = await cliente.PutAsJsonAsync($"/laudos/{numero}", Dados("Alterado"));
        var novaExportacao = await ExportarAsync(cliente, numero, Dados("Alterado"));

        Assert.Equal(HttpStatusCode.Conflict, alteracao.StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, novaExportacao.StatusCode);
        var atual = await LaudoUnicoAsync();
        Assert.Equal(exportado.Conteudo, atual.Conteudo);
        Assert.Equal(exportado.ExportadoEm, atual.ExportadoEm);
        Assert.Equal(exportado.AtualizadoEm, atual.AtualizadoEm);
    }

    [Fact]
    public async Task AlteracaoLidaAntesDaExportacaoNaoEhGravadaDepoisDela()
    {
        await using var api = CriarApi();
        var numero = await CriarLaudoAsync(Cliente(api));
        await using var contexto = banco.CriarContexto();
        var repositorio = new LaudosRepository(contexto);
        var laudo = (await repositorio.BuscarAsync(numero, Dono))!;

        await ExportarAsync(Cliente(api), numero);
        laudo.NomePaciente = "Alterado";

        Assert.False(await repositorio.SalvarAsync());
        Assert.Equal(NomePaciente, (await LaudoUnicoAsync()).NomePaciente);
    }

    [Theory]
    [InlineData("""[{ "insert": "Medindo {dimensao} cm\n" }]""")]
    [InlineData("""[{ "insert": "Medindo {dim" }, { "insert": "ensao}", "attributes": { "bold": true } }, { "insert": "\n" }]""")]
    public async Task MarcacaoPendenteBloqueiaSemGravar(string ops)
    {
        await using var api = CriarApi();
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);
        var dados = Dados();
        dados["conteudo"]!["ops"] = JsonNode.Parse(ops);

        var resposta = await ExportarAsync(cliente, numero, dados);

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        var erros = JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!["errors"]!.AsObject();
        Assert.Equal(["conteudo"], erros.Select(e => e.Key));
        await AssertRascunhoIntactoAsync();
    }

    [Fact]
    public async Task DadoInvalidoBloqueiaSemGravar()
    {
        await using var api = CriarApi();
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);
        var dados = Dados();
        dados["nomePaciente"] = "";

        Assert.Equal(HttpStatusCode.BadRequest, (await ExportarAsync(cliente, numero, dados)).StatusCode);
        await AssertRascunhoIntactoAsync();
    }

    [Fact]
    public async Task CaractereQueOPdfNaoAceitaBloqueiaSemLevarOTextoAoLog()
    {
        await using var api = CriarApi();
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);

        var resposta = await ExportarAsync(cliente, numero, Dados($"{TextoDoLaudo} 😀"));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
        await AssertRascunhoIntactoAsync();
        Assert.DoesNotContain(_logs.Mensagens, m => m.Contains(TextoDoLaudo));
    }

    private class PdfComFalha : IPdfLaudo
    {
        public byte[]? Gerar(Laudo laudo) => throw new InvalidOperationException("Falha simulada.");
    }

    [Fact]
    public async Task FalhaAoGerarOPdfNaoEncerraOLaudo()
    {
        await using var api = CriarApi(new PdfComFalha());
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);

        Assert.Equal(HttpStatusCode.InternalServerError, (await ExportarAsync(cliente, numero)).StatusCode);
        await AssertRascunhoIntactoAsync();
    }

    [Fact]
    public async Task PdfTrazOQueEstaSalvoComNomeDeArquivoSemDadosDoPaciente()
    {
        await using var api = CriarApi();
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);
        await ExportarAsync(cliente, numero);

        var resposta = await cliente.GetAsync($"/laudos/{numero}/pdf");

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        Assert.Equal("application/pdf", resposta.Content.Headers.ContentType!.MediaType);
        Assert.Equal($"laudo-{numero}.pdf", resposta.Content.Headers.ContentDisposition!.FileName);
        using var pdf = PdfDocument.Open(await resposta.Content.ReadAsByteArrayAsync());
        var texto = string.Join(' ', pdf.GetPage(1).GetWords().Select(p => p.Text));
        Assert.Contains(NomePaciente, texto);
        Assert.Contains(TextoDoLaudo, texto);
        Assert.DoesNotContain(_logs.Mensagens, m => m.Contains(NomePaciente) || m.Contains(TextoDoLaudo));
    }

    [Fact]
    public async Task LaudoNaoExportadoNaoTemPdf()
    {
        await using var api = CriarApi();
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);

        Assert.Equal(HttpStatusCode.Conflict, (await cliente.GetAsync($"/laudos/{numero}/pdf")).StatusCode);
    }

    [Fact]
    public async Task LaudoDeOutroUsuarioDevolve404NaExportacaoENoPdf()
    {
        await using var api = CriarApi();
        var numero = await CriarLaudoAsync(Cliente(api));
        var intruso = Cliente(api, OutroUsuario);

        Assert.Equal(HttpStatusCode.NotFound, (await ExportarAsync(intruso, numero)).StatusCode);
        await AssertRascunhoIntactoAsync();
        await ExportarAsync(Cliente(api), numero);
        Assert.Equal(HttpStatusCode.NotFound, (await ExportarAsync(intruso, numero)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await intruso.GetAsync($"/laudos/{numero}/pdf")).StatusCode);
    }

    [Fact]
    public async Task SemTokenDevolve401()
    {
        await using var api = CriarApi();
        var cliente = api.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await ExportarAsync(cliente, 1)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await cliente.GetAsync("/laudos/1/pdf")).StatusCode);
    }
}
