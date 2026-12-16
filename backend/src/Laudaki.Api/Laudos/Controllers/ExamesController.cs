using Laudaki.Api.Laudos.Dtos;
using Laudaki.Api.Laudos.Services;
using Microsoft.AspNetCore.Mvc;

namespace Laudaki.Api.Laudos.Controllers;

[ApiController]
[Route("exames")]
public class ExamesController(IExamesService servico) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<ExameDto>>> Listar() => await servico.ListarAsync();
}
