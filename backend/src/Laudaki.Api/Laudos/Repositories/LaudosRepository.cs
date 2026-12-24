using Laudaki.Api.Dados;
using Laudaki.Api.Laudos.Entities;
using Microsoft.EntityFrameworkCore;

namespace Laudaki.Api.Laudos.Repositories;

public class LaudosRepository(LaudakiDbContext contexto) : ILaudosRepository
{
    // Restrita ao dono: laudo de outro usuário é indistinguível de um inexistente.
    public Task<Laudo?> BuscarAsync(long id, Guid usuarioId) =>
        contexto.Laudos.Include(l => l.TipoExame).SingleOrDefaultAsync(l => l.Id == id && l.UsuarioId == usuarioId);

    public void Adicionar(Laudo laudo) => contexto.Laudos.Add(laudo);

    public Task SalvarAsync() => contexto.SaveChangesAsync();
}
