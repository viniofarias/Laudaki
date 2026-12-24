using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Laudaki.Api.Tests;

// Os endpoints /exames exigem token válido (docs/CONTEXTO.md, seção 4.11).
public class AutorizacaoExamesTests(BancoMigradoFixture banco) : IClassFixture<BancoMigradoFixture>
{
    private WebApplicationFactory<Program> CriarApi() =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(b => b
            .UseEnvironment("Testing")
            .UseSetting("ConnectionStrings:Laudaki", banco.ConnectionString)
            .UseSetting("Jwt:Chave", TokenDeTeste.Chave));

    [Theory]
    [InlineData("/exames")]
    [InlineData("/exames/abdome_total")]
    public async Task SemTokenDevolve401(string caminho)
    {
        await using var api = CriarApi();

        var resposta = await api.CreateClient().GetAsync(caminho);

        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
    }

    [Theory]
    [InlineData("/exames")]
    [InlineData("/exames/abdome_total")]
    public async Task ComTokenExpiradoDevolve401(string caminho)
    {
        await using var api = CriarApi();
        // Dentro dos 5 minutos que o ASP.NET toleraria por padrão.
        var token = TokenDeTeste.Emitir(validade: TimeSpan.FromSeconds(-5));

        var resposta = await api.CriarClienteAutenticado(token).GetAsync(caminho);

        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
    }

    [Fact]
    public async Task ComTokenAssinadoPorOutraChaveDevolve401()
    {
        await using var api = CriarApi();
        var token = TokenDeTeste.Emitir(chave: "outra-chave-que-a-api-nao-conhece-de-forma-alguma");

        var resposta = await api.CriarClienteAutenticado(token).GetAsync("/exames");

        Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
    }

    [Theory]
    [InlineData("/exames", HttpStatusCode.OK)]
    [InlineData("/exames/inexistente", HttpStatusCode.NotFound)]
    public async Task ComTokenValidoChegaAoEndpoint(string caminho, HttpStatusCode esperado)
    {
        await using var api = CriarApi();

        var resposta = await api.CriarClienteAutenticado().GetAsync(caminho);

        Assert.Equal(esperado, resposta.StatusCode);
    }

    [Fact]
    public async Task HealthContinuaAberto()
    {
        await using var api = CriarApi();

        var resposta = await api.CreateClient().GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
    }
}
