using Laudaki.Api.Acesso.Entities;

namespace Laudaki.Api.Acesso.Repositories;

public interface IUsuariosRepository
{
    Task<Usuario?> BuscarPorEmailAsync(string email);
    void Adicionar(Usuario usuario);
    Task SalvarAsync();
}
