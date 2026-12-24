using System.Security.Claims;
using Laudaki.Api.Acesso.Dtos;
using Laudaki.Api.Acesso.Entities;
using Laudaki.Api.Acesso.Repositories;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Laudaki.Api.Acesso.Services;

public class LoginService(IUsuariosRepository repositorio, IPasswordHasher<Usuario> hasher, ChaveJwt chaveJwt)
    : ILoginService
{
    private static readonly TimeSpan Validade = TimeSpan.FromHours(8);

    private static readonly Usuario UsuarioFicticio = CriarUsuarioFicticio();

    public async Task<TokenDto?> EntrarAsync(LoginDto login)
    {
        var usuario = await repositorio.BuscarPorEmailAsync(login.Email);

        // Sem usuário, verifica um hash fictício: o tempo de resposta não revela quais e-mails existem.
        var conferido = usuario ?? UsuarioFicticio;
        var senhaCorreta = hasher.VerifyHashedPassword(conferido, conferido.SenhaHash, login.Senha)
            != PasswordVerificationResult.Failed;

        return usuario is { Ativo: true } && senhaCorreta ? new TokenDto { Token = EmitirToken(usuario) } : null;
    }

    private string EmitirToken(Usuario usuario)
    {
        var agora = DateTime.UtcNow;
        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(
            [
                new Claim(JwtRegisteredClaimNames.Sub, usuario.Id.ToString()),
                new Claim(JwtRegisteredClaimNames.Name, usuario.Nome),
            ]),
            IssuedAt = agora,
            NotBefore = agora,
            Expires = agora + Validade,
            SigningCredentials = new SigningCredentials(chaveJwt.Chave, SecurityAlgorithms.HmacSha256),
        });
    }

    private static Usuario CriarUsuarioFicticio()
    {
        var usuario = new Usuario { Email = "", Nome = "", SenhaHash = "" };
        usuario.SenhaHash = new PasswordHasher<Usuario>().HashPassword(usuario, Guid.NewGuid().ToString());
        return usuario;
    }
}
