using Laudaki.Api.Laudos.Entities;

namespace Laudaki.Api.Laudos.Repositories;

public interface ITiposExameRepository
{
    Task<List<TipoExame>> ListarAsync();
    Task<TipoExame?> BuscarPorIdentificadorAsync(string identificador);
    void Adicionar(TipoExame tipoExame);
    Task SalvarAsync();
}
