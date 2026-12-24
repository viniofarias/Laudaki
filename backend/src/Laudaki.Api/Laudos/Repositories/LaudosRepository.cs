using Laudaki.Api.Dados;
using Laudaki.Api.Laudos.Dtos;
using Laudaki.Api.Laudos.Entities;
using Microsoft.EntityFrameworkCore;

namespace Laudaki.Api.Laudos.Repositories;

public class LaudosRepository(LaudakiDbContext contexto) : ILaudosRepository
{
    // Restrita ao dono: laudo de outro usuário é indistinguível de um inexistente.
    public Task<Laudo?> BuscarAsync(long id, Guid usuarioId) =>
        contexto.Laudos.Include(l => l.TipoExame).SingleOrDefaultAsync(l => l.Id == id && l.UsuarioId == usuarioId);

    public async Task<(List<LaudoResumido> Laudos, int Total)> ListarAsync(
        BuscaLaudosDto busca, Guid usuarioId, int porPagina)
    {
        var consulta = contexto.Laudos.Where(l => l.UsuarioId == usuarioId);

        if (busca.Numero is { } numero)
        {
            consulta = consulta.Where(l => l.Id == numero);
        }

        if (!string.IsNullOrWhiteSpace(busca.NomePaciente))
        {
            var nome = busca.NomePaciente.Trim();
            // Vira `strpos`, e não `LIKE`: % e _ digitados são texto comum.
            consulta = consulta.Where(l => EF.Functions.Unaccent(l.NomePaciente).ToLower()
                .Contains(EF.Functions.Unaccent(nome).ToLower()));
        }

        if (busca.DataNascimento is { } dataNascimento)
        {
            consulta = consulta.Where(l => l.DataNascimento == dataNascimento);
        }

        if (busca.DataExame is { } dataExame)
        {
            consulta = consulta.Where(l => l.DataExame == dataExame);
        }

        var total = await consulta.CountAsync();
        var laudos = await consulta
            .OrderByDescending(l => l.AtualizadoEm)
            .ThenByDescending(l => l.Id)
            .Skip((busca.Pagina - 1) * porPagina)
            .Take(porPagina)
            .Select(l => new LaudoResumido
            {
                Id = l.Id,
                NomePaciente = l.NomePaciente,
                DataNascimento = l.DataNascimento,
                DataExame = l.DataExame,
                IdentificadorExame = l.TipoExame!.Identificador,
                AtualizadoEm = l.AtualizadoEm,
                Exportado = l.ExportadoEm != null,
            })
            .ToListAsync();
        return (laudos, total);
    }

    public void Adicionar(Laudo laudo) => contexto.Laudos.Add(laudo);

    public Task<bool> ExisteAsync(long id, Guid usuarioId) =>
        contexto.Laudos.AnyAsync(l => l.Id == id && l.UsuarioId == usuarioId);

    // Um único comando, sem ler o laudo: uma exportação simultânea não impede a exclusão.
    public async Task<bool> ExcluirAsync(long id, Guid usuarioId) =>
        await contexto.Laudos.Where(l => l.Id == id && l.UsuarioId == usuarioId).ExecuteDeleteAsync() > 0;

    public async Task<bool> SalvarAsync()
    {
        try
        {
            await contexto.SaveChangesAsync();
            return true;
        }
        catch (DbUpdateConcurrencyException)
        {
            return false;
        }
    }
}
