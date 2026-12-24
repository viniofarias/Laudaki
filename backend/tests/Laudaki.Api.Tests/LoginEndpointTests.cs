using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using Laudaki.Api.Acesso.Entities;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Laudaki.Api.Tests;

public class LoginEndpointTests(BancoMigradoFixture banco) : IClassFixture<BancoMigradoFixture>, IAsyncLifetime
{
    private const string Email = "medico@exemplo.com";
    private const string Senha = "senha-de-teste";

    // Fora de Development, com os dados do usuário configurados: só o InitializeAsync cria usuários.
    private WebApplicationFactory<Program> CriarApi(string ambiente = "Testing", string senha = Senha) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(b => b
            .UseEnvironment(ambiente)
            .UseSetting("ConnectionStrings:Laudaki", banco.ConnectionString)
            .UseSetting("Jwt:Chave", TokenDeTeste.Chave)
            .UseSetting("UsuarioDesenvolvimento:Email", "Dev@Exemplo.com")
            .UseSetting("UsuarioDesenvolvimento:Senha", senha)
            .UseSetting("UsuarioDesenvolvimento:Nome", "Usuário Dev"));

    public async Task InitializeAsync()
    {
        await banco.ExecutarAsync("TRUNCATE usuarios CASCADE");
        await using var contexto = banco.CriarContexto();
        contexto.Usuarios.AddRange(NovoUsuario(Email, ativo: true), NovoUsuario("inativo@exemplo.com", ativo: false));
        await contexto.SaveChangesAsync();
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private static Usuario NovoUsuario(string email, bool ativo)
    {
        var usuario = new Usuario
        {
            Email = email,
            SenhaHash = "",
            Nome = "Médico Teste",
            Ativo = ativo,
            CriadoEm = DateTime.UtcNow,
        };
        usuario.SenhaHash = new PasswordHasher<Usuario>().HashPassword(usuario, Senha);
        return usuario;
    }

    private static Task<HttpResponseMessage> EntrarAsync(
        WebApplicationFactory<Program> api, string email, string senha) =>
        api.CreateClient().PostAsJsonAsync("/login", new { email, senha });

    private Task<List<string[]>> UsuariosDevAsync() =>
        banco.ConsultarAsync("SELECT nome, senha_hash FROM usuarios WHERE lower(email) = 'dev@exemplo.com'");

    [Theory]
    [InlineData(Email)]
    [InlineData("  Medico@Exemplo.COM ")]
    public async Task LoginValidoDevolveTokenDe8HorasQueAbreOsExames(string email)
    {
        await using var api = CriarApi();

        var resposta = await EntrarAsync(api, email, Senha);

        Assert.Equal(HttpStatusCode.OK, resposta.StatusCode);
        var corpo = JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!.AsObject();
        Assert.Equal(["token"], corpo.Select(c => c.Key));
        var token = corpo["token"]!.GetValue<string>();
        var conteudo = new JsonWebToken(token);
        Assert.Equal("Médico Teste", conteudo.GetClaim("name").Value);
        Assert.Equal(TimeSpan.FromHours(8), conteudo.ValidTo - conteudo.IssuedAt);

        var exames = await api.CriarClienteAutenticado(token).GetAsync("/exames");
        Assert.Equal(HttpStatusCode.OK, exames.StatusCode);
    }

    [Fact]
    public async Task FalhasDeLoginTemAMesmaResposta()
    {
        await using var api = CriarApi();

        var respostas = new[]
        {
            await EntrarAsync(api, Email, "senha-errada"),
            await EntrarAsync(api, "ninguem@exemplo.com", Senha),
            await EntrarAsync(api, "inativo@exemplo.com", Senha),
        };

        var corpos = new List<string>();
        foreach (var resposta in respostas)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, resposta.StatusCode);
            var corpo = JsonNode.Parse(await resposta.Content.ReadAsStringAsync())!.AsObject();
            corpo.Remove("traceId"); // muda a cada requisição
            corpos.Add(corpo.ToJsonString());
        }
        Assert.Single(corpos.Distinct());
    }

    [Theory]
    [InlineData("""{ "email": "medico@exemplo.com" }""")]
    [InlineData("""{ "email": "", "senha": "" }""")]
    public async Task LoginIncompletoDevolve400(string json)
    {
        await using var api = CriarApi();

        var resposta = await api.CreateClient().PostAsync(
            "/login", new StringContent(json, System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, resposta.StatusCode);
    }

    [Fact]
    public async Task EmDevelopmentReiniciarNaoDuplicaOUsuarioEAtualizaASenha()
    {
        await using (var api = CriarApi("Development"))
        {
            Assert.Equal(HttpStatusCode.OK, (await EntrarAsync(api, "dev@exemplo.com", Senha)).StatusCode);
        }
        var primeira = Assert.Single(await UsuariosDevAsync());

        await using (var api = CriarApi("Development"))
        {
            api.CreateClient();
        }
        Assert.Equal(primeira, Assert.Single(await UsuariosDevAsync()));

        await using (var api = CriarApi("Development", senha: "senha-nova"))
        {
            Assert.Equal(HttpStatusCode.OK, (await EntrarAsync(api, "dev@exemplo.com", "senha-nova")).StatusCode);
            Assert.Equal(HttpStatusCode.Unauthorized, (await EntrarAsync(api, "dev@exemplo.com", Senha)).StatusCode);
        }
        Assert.Single(await UsuariosDevAsync());
    }

    [Theory]
    [InlineData("Testing")]
    [InlineData("Production")]
    public async Task ForaDeDevelopmentNaoCriaUsuario(string ambiente)
    {
        await using var api = CriarApi(ambiente);

        api.CreateClient();

        Assert.Empty(await UsuariosDevAsync());
    }
}
