using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Laudaki.Api.Acesso.Entities;
using Laudaki.Api.Laudos.Entities;
using Laudaki.Api.Laudos.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Laudaki.Api.Tests;

// Exclusão de laudos (docs/MODELO_DE_DADOS.md, seção 3.1). Todos os dados são fictícios.
public class ExclusaoLaudosTests(BancoMigradoFixture banco) : IClassFixture<BancoMigradoFixture>, IAsyncLifetime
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
        contexto.TiposExame.Add(new TipoExame
        {
            Identificador = "exame_a",
            Template = "{}",
            Versao = 1,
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

    private static JsonObject Dados() => new()
    {
        ["tipoExame"] = "exame_a",
        ["versaoTemplate"] = 1,
        ["nomePaciente"] = NomePaciente,
        ["dataNascimento"] = "1980-02-29",
        ["dataExame"] = "2026-01-15",
        ["preenchimento"] = new JsonObject(),
        ["conteudo"] = new JsonObject { ["ops"] = new JsonArray(new JsonObject { ["insert"] = $"{TextoDoLaudo}\n" }) },
    };

    private static async Task<long> CriarLaudoAsync(HttpClient cliente, bool exportado = false)
    {
        var resposta = await cliente.PostAsJsonAsync("/laudos", Dados());
        Assert.Equal(HttpStatusCode.Created, resposta.StatusCode);
        var numero = JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!["numero"]!.GetValue<long>();
        if (exportado)
        {
            Assert.Equal(HttpStatusCode.OK, (await ExportarAsync(cliente, numero)).StatusCode);
        }

        return numero;
    }

    private static Task<HttpResponseMessage> ExportarAsync(HttpClient cliente, long numero) =>
        cliente.PostAsJsonAsync($"/laudos/{numero}/exportacao", Dados());

    private async Task<List<long>> NumerosNoBancoAsync()
    {
        await using var contexto = banco.CriarContexto();
        return await contexto.Laudos.Select(l => l.Id).Order().ToListAsync();
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task ExcluiSoOLaudoPedidoESemReutilizarONumero(bool exportado)
    {
        await using var api = CriarApi();
        var cliente = Cliente(api);
        var mantido = await CriarLaudoAsync(cliente);
        var excluido = await CriarLaudoAsync(cliente, exportado);

        var resposta = await cliente.DeleteAsync($"/laudos/{excluido}");

        Assert.Equal(HttpStatusCode.NoContent, resposta.StatusCode);
        Assert.Equal([mantido], await NumerosNoBancoAsync());
        Assert.True(await CriarLaudoAsync(cliente) > excluido);
        Assert.DoesNotContain(_logs.Mensagens, m => m.Contains(NomePaciente) || m.Contains(TextoDoLaudo));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task LaudoDeOutroUsuarioDevolve404ComoUmInexistenteEContinuaNoBanco(bool exportado)
    {
        await using var api = CriarApi();
        var numero = await CriarLaudoAsync(Cliente(api), exportado);
        var intruso = Cliente(api, OutroUsuario);

        Assert.Equal(HttpStatusCode.NotFound, (await intruso.DeleteAsync($"/laudos/{numero}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await intruso.DeleteAsync("/laudos/999")).StatusCode);
        Assert.Equal([numero], await NumerosNoBancoAsync());
    }

    [Fact]
    public async Task SemTokenDevolve401EMantemOLaudo()
    {
        await using var api = CriarApi();
        var numero = await CriarLaudoAsync(Cliente(api));

        var resposta = await api.CreateClient().DeleteAsync($"/laudos/{numero}");

        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
        Assert.Equal([numero], await NumerosNoBancoAsync());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task QualquerAcaoEmLaudoExcluidoDevolve404(bool exportado)
    {
        await using var api = CriarApi();
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente, exportado);
        await cliente.DeleteAsync($"/laudos/{numero}");

        HttpResponseMessage[] respostas =
        [
            await cliente.GetAsync($"/laudos/{numero}"),
            await cliente.PutAsJsonAsync($"/laudos/{numero}", Dados()),
            await ExportarAsync(cliente, numero),
            await cliente.GetAsync($"/laudos/{numero}/pdf"),
            await cliente.DeleteAsync($"/laudos/{numero}"),
        ];

        Assert.All(respostas, r => Assert.Equal(HttpStatusCode.NotFound, r.StatusCode));
        Assert.Empty(await NumerosNoBancoAsync());
    }

    // A geração do PDF acontece entre a leitura e a gravação da exportação.
    private class PdfComAcaoDeOutraAba(Action<long> acao) : IPdfLaudo
    {
        public byte[]? Gerar(Laudo laudo)
        {
            acao(laudo.Id);
            return [];
        }
    }

    [Fact]
    public async Task LaudoExcluidoDuranteAExportacaoDevolve404ENaoJaExportado()
    {
        await using var api = CriarApi(new PdfComAcaoDeOutraAba(numero =>
        {
            using var contexto = banco.CriarContexto();
            Assert.Equal(1, contexto.Laudos.Where(l => l.Id == numero).ExecuteDelete());
        }));
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);

        Assert.Equal(HttpStatusCode.NotFound, (await ExportarAsync(cliente, numero)).StatusCode);
        Assert.Empty(await NumerosNoBancoAsync());
    }

    [Fact]
    public async Task LaudoExportadoPorOutraAbaDuranteAExportacaoContinuaDevolvendo409()
    {
        await using var api = CriarApi(new PdfComAcaoDeOutraAba(numero =>
        {
            using var contexto = banco.CriarContexto();
            contexto.Laudos.Where(l => l.Id == numero)
                .ExecuteUpdate(s => s.SetProperty(l => l.ExportadoEm, DateTime.UtcNow));
        }));
        var cliente = Cliente(api);
        var numero = await CriarLaudoAsync(cliente);

        Assert.Equal(HttpStatusCode.Conflict, (await ExportarAsync(cliente, numero)).StatusCode);
        Assert.Equal([numero], await NumerosNoBancoAsync());
    }
}
