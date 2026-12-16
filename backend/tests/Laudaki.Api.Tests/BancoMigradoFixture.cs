using Laudaki.Api.Dados;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Testcontainers.PostgreSql;

namespace Laudaki.Api.Tests;

// Postgres real e descartável, com as migrações aplicadas sobre um banco limpo.
public class BancoMigradoFixture : IAsyncLifetime
{
    private readonly PostgreSqlContainer _container = new PostgreSqlBuilder("postgres:17").Build();

    public string ConnectionString => _container.GetConnectionString();

    public async Task InitializeAsync()
    {
        await _container.StartAsync();
        await using var contexto = CriarContexto();
        await contexto.Database.MigrateAsync();
    }

    public LaudakiDbContext CriarContexto() =>
        new(new DbContextOptionsBuilder<LaudakiDbContext>().UseNpgsql(ConnectionString).Options);

    public async Task ExecutarAsync(string sql)
    {
        await using var conexao = new NpgsqlConnection(ConnectionString);
        await conexao.OpenAsync();
        await using var comando = new NpgsqlCommand(sql, conexao);
        await comando.ExecuteNonQueryAsync();
    }

    public Task DisposeAsync() => _container.DisposeAsync().AsTask();

    public async Task<List<string[]>> ConsultarAsync(string sql)
    {
        await using var conexao = new NpgsqlConnection(ConnectionString);
        await conexao.OpenAsync();
        await using var comando = new NpgsqlCommand(sql, conexao);
        await using var leitor = await comando.ExecuteReaderAsync();
        var linhas = new List<string[]>();
        while (await leitor.ReadAsync())
        {
            var linha = new string[leitor.FieldCount];
            for (var i = 0; i < leitor.FieldCount; i++)
            {
                linha[i] = Convert.ToString(leitor.GetValue(i)) ?? "";
            }
            linhas.Add(linha);
        }
        return linhas;
    }
}
