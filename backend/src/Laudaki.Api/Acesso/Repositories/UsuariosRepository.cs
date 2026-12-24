using Laudaki.Api.Acesso.Entities;
using Laudaki.Api.Dados;
using Microsoft.EntityFrameworkCore;

namespace Laudaki.Api.Acesso.Repositories;

public class UsuariosRepository(LaudakiDbContext contexto) : IUsuariosRepository
{
    // O e-mail é guardado em minúsculas (docs/MODELO_DE_DADOS.md, seção 2.3).
    public Task<Usuario?> BuscarPorEmailAsync(string email)
    {
        var normalizado = email.Trim().ToLowerInvariant();
        return contexto.Usuarios.SingleOrDefaultAsync(u => u.Email == normalizado);
    }

    public void Adicionar(Usuario usuario)
    {
        usuario.Email = usuario.Email.Trim().ToLowerInvariant();
        contexto.Usuarios.Add(usuario);
    }

    public Task SalvarAsync() => contexto.SaveChangesAsync();
}
