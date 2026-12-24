using Laudaki.Api.Acesso.Dtos;
using Laudaki.Api.Acesso.Services;
using Microsoft.AspNetCore.Mvc;

namespace Laudaki.Api.Acesso.Controllers;

[ApiController]
[Route("login")]
public class LoginController(ILoginService servico) : ControllerBase
{
    [HttpPost]
    public async Task<ActionResult<TokenDto>> Entrar(LoginDto login)
    {
        var token = await servico.EntrarAsync(login);
        return token is null ? Unauthorized() : token;
    }
}
