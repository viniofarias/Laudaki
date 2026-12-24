using Laudaki.Api.Laudos.Dtos;
using Laudaki.Api.Laudos.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Laudaki.Api.Laudos.Controllers;

[ApiController]
[Authorize]
[Route("laudos")]
[RequestSizeLimit(TamanhoMaximoRequisicao)]
public class LaudosController(ILaudosService servico) : ControllerBase
{
    private const int TamanhoMaximoRequisicao = 1024 * 1024;

    // POST, e não GET: os filtros são dados de paciente e não podem ir no endereço.
    [HttpPost("busca")]
    public async Task<ActionResult<PaginaLaudosDto>> Buscar(BuscaLaudosDto busca)
    {
        if (UsuarioDoToken() is not { } usuarioId)
        {
            return Unauthorized();
        }

        var resultado = await servico.BuscarAsync(busca, usuarioId);
        return resultado.Pagina is null ? DadosInvalidos(resultado.Erros) : resultado.Pagina;
    }

    [HttpGet("{numero:long}")]
    public async Task<ActionResult<LaudoDto>> Consultar(long numero)
    {
        if (UsuarioDoToken() is not { } usuarioId)
        {
            return Unauthorized();
        }

        var laudo = await servico.ConsultarAsync(numero, usuarioId);
        return laudo is null ? NotFound() : laudo;
    }

    [HttpPost]
    public async Task<ActionResult<LaudoSalvoDto>> Criar(SalvarLaudoDto dados)
    {
        if (UsuarioDoToken() is not { } usuarioId)
        {
            return Unauthorized();
        }

        var resultado = await servico.CriarAsync(dados, usuarioId);
        return resultado.Erros.Count > 0
            ? DadosInvalidos(resultado.Erros)
            : StatusCode(StatusCodes.Status201Created, new LaudoSalvoDto(resultado.Numero));
    }

    [HttpPut("{numero:long}")]
    public async Task<ActionResult<LaudoSalvoDto>> Atualizar(long numero, SalvarLaudoDto dados)
    {
        if (UsuarioDoToken() is not { } usuarioId)
        {
            return Unauthorized();
        }

        return Responder(await servico.AtualizarAsync(numero, dados, usuarioId));
    }

    [HttpPost("{numero:long}/exportacao")]
    public async Task<ActionResult<LaudoSalvoDto>> Exportar(long numero, SalvarLaudoDto dados)
    {
        if (UsuarioDoToken() is not { } usuarioId)
        {
            return Unauthorized();
        }

        return Responder(await servico.ExportarAsync(numero, dados, usuarioId));
    }

    [HttpDelete("{numero:long}")]
    public async Task<IActionResult> Excluir(long numero)
    {
        if (UsuarioDoToken() is not { } usuarioId)
        {
            return Unauthorized();
        }

        return await servico.ExcluirAsync(numero, usuarioId) ? NoContent() : NotFound();
    }

    // Só de laudo exportado: um rascunho não pode circular como PDF final.
    [HttpGet("{numero:long}/pdf")]
    public async Task<IActionResult> BaixarPdf(long numero)
    {
        if (UsuarioDoToken() is not { } usuarioId)
        {
            return Unauthorized();
        }

        var resultado = await servico.GerarPdfAsync(numero, usuarioId);
        if (resultado is null)
        {
            return NotFound();
        }

        return resultado.Pdf is null ? Conflict() : File(resultado.Pdf, "application/pdf", $"laudo-{numero}.pdf");
    }

    private ActionResult<LaudoSalvoDto> Responder(ResultadoSalvamento? resultado)
    {
        if (resultado is null)
        {
            return NotFound();
        }

        if (resultado.JaExportado)
        {
            return Conflict();
        }

        return resultado.Erros.Count > 0 ? DadosInvalidos(resultado.Erros) : new LaudoSalvoDto(resultado.Numero);
    }

    // O dono vem sempre do token, nunca do corpo da requisição.
    private Guid? UsuarioDoToken() =>
        Guid.TryParse(User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var id) ? id : null;

    private BadRequestObjectResult DadosInvalidos(Dictionary<string, string[]> erros) =>
        BadRequest(new ValidationProblemDetails(erros) { Status = StatusCodes.Status400BadRequest });
}
