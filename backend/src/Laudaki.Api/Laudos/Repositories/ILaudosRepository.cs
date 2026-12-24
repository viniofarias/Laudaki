using Laudaki.Api.Laudos.Entities;

namespace Laudaki.Api.Laudos.Repositories;

public interface ILaudosRepository
{
    Task<Laudo?> BuscarAsync(long id, Guid usuarioId);
    void Adicionar(Laudo laudo);
    Task SalvarAsync();
}
