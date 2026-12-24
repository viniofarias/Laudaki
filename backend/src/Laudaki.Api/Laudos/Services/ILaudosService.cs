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

    // Salva os dados e encerra o laudo, tudo ou nada. `null` como acima.
    Task<ResultadoSalvamento?> ExportarAsync(long numero, SalvarLaudoDto dados, Guid usuarioId);

    // Gerado a cada chamada a partir do que está salvo. `null` como acima.
    Task<ResultadoPdf?> GerarPdfAsync(long numero, Guid usuarioId);

    // Definitiva, também para laudo exportado. Falso se o usuário não tem laudo com esse número.
    Task<bool> ExcluirAsync(long numero, Guid usuarioId);
}
