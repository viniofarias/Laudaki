using Laudaki.Api.Laudos.Dtos;

namespace Laudaki.Api.Laudos.Services;

public interface ILaudosService
{
    Task<ResultadoBusca> BuscarAsync(BuscaLaudosDto busca, Guid usuarioId);

    // `null` indica que o usuário não tem laudo com esse número.
    Task<LaudoDto?> ConsultarAsync(long numero, Guid usuarioId);
    Task<ResultadoSalvamento> CriarAsync(SalvarLaudoDto dados, Guid usuarioId);

    // `null` indica que o usuário não tem laudo com esse número.
    Task<ResultadoSalvamento?> AtualizarAsync(long numero, SalvarLaudoDto dados, Guid usuarioId);
}
