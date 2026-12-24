using Laudaki.Api.Laudos.Dtos;
using Laudaki.Api.Laudos.Entities;

namespace Laudaki.Api.Laudos.Repositories;

public interface ILaudosRepository
{
    Task<Laudo?> BuscarAsync(long id, Guid usuarioId);

    // Dos alterados mais recentemente para os mais antigos. O total considera os filtros, e não a página.
    Task<(List<LaudoResumido> Laudos, int Total)> ListarAsync(BuscaLaudosDto busca, Guid usuarioId, int porPagina);
    void Adicionar(Laudo laudo);

    Task<bool> ExisteAsync(long id, Guid usuarioId);

    // Imediata, sem passar por `SalvarAsync`. Falso se o usuário não tem laudo com esse número.
    Task<bool> ExcluirAsync(long id, Guid usuarioId);

    // Falso se um laudo foi exportado ou excluído por outra requisição depois de lido: nada é gravado.
    Task<bool> SalvarAsync();
}
