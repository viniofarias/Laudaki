using Laudaki.Api.Laudos.Dtos;
using Laudaki.Api.Laudos.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Laudaki.Api.Laudos.Controllers;

[ApiController]
[Authorize]
[Route("exames")]
public class ExamesController(IExamesService servico) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<ExameDto>>> Listar() => await servico.ListarAsync();

    [HttpGet("{identificador}")]
    public async Task<ActionResult<TemplateExameDto>> BuscarTemplate(string identificador)
    {
        var template = await servico.BuscarTemplateAsync(identificador);
        return template is null ? NotFound() : template;
    }
}
