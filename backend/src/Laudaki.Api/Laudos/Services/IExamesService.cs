using Laudaki.Api.Laudos.Dtos;

namespace Laudaki.Api.Laudos.Services;

public interface IExamesService
{
    Task<List<ExameDto>> ListarAsync();
    Task<TemplateExameDto?> BuscarTemplateAsync(string identificador);
}
