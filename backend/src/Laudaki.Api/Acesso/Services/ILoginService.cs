using Laudaki.Api.Acesso.Dtos;

namespace Laudaki.Api.Acesso.Services;

public interface ILoginService
{
    // `null` em qualquer falha: quem chama não sabe se foi o e-mail, a senha ou o usuário inativo.
    Task<TokenDto?> EntrarAsync(LoginDto login);
}
