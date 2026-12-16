using Laudaki.Api.Dados;
using Laudaki.Api.Laudos.Entities;
using Microsoft.EntityFrameworkCore;

namespace Laudaki.Api.Laudos.Repositories;

public class TiposExameRepository(LaudakiDbContext contexto) : ITiposExameRepository
{
    public Task<List<TipoExame>> ListarAsync() => contexto.TiposExame.AsNoTracking().ToListAsync();

    public Task<TipoExame?> BuscarPorIdentificadorAsync(string identificador) =>
        contexto.TiposExame.SingleOrDefaultAsync(t => t.Identificador == identificador);

    public void Adicionar(TipoExame tipoExame) => contexto.TiposExame.Add(tipoExame);

    public Task SalvarAsync() => contexto.SaveChangesAsync();
}
