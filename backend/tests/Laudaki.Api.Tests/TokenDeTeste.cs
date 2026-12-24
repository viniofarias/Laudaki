using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Laudaki.Api.Tests;

// Emite tokens por fora da API, para testar os endpoints protegidos sem depender do login.
public static class TokenDeTeste
{
    public const string Chave = "chave-usada-apenas-nos-testes-automatizados";

    public static string Emitir(TimeSpan? validade = null, string chave = Chave, Guid? usuario = null)
    {
        var expira = DateTime.UtcNow + (validade ?? TimeSpan.FromMinutes(5));
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity([new Claim(JwtRegisteredClaimNames.Sub, (usuario ?? Guid.NewGuid()).ToString())]),
            IssuedAt = expira.AddHours(-1),
            NotBefore = expira.AddHours(-1),
            Expires = expira,
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(Encoding.UTF8.GetBytes(chave)), SecurityAlgorithms.HmacSha256),
        });
    }

    public static HttpClient CriarClienteAutenticado(this WebApplicationFactory<Program> api, string? token = null)
    {
        var cliente = api.CreateClient();
        cliente.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token ?? Emitir());
        return cliente;
    }
}
