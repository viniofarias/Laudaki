namespace Laudaki.Api.Tests;

// Confere o esquema criado pela migração contra docs/MODELO_DE_DADOS.md.
public class EsquemaBancoTests(BancoMigradoFixture banco) : IClassFixture<BancoMigradoFixture>
{
    private const string Texto = "text";
    private const string Inteiro = "integer";
    private const string DataHora = "timestamp with time zone";

    private static readonly Dictionary<string, (string Coluna, string Tipo)[]> ColunasEsperadas = new()
    {
        ["tipos_exame"] =
        [
            ("id", Inteiro), ("identificador", Texto), ("template", "jsonb"), ("versao", Inteiro),
            ("criado_em", DataHora), ("atualizado_em", DataHora),
        ],
        ["laudos"] =
        [
            ("id", "bigint"), ("tipo_exame_id", Inteiro), ("versao_template", Inteiro), ("usuario_id", "uuid"),
            ("nome_paciente", Texto), ("data_nascimento", "date"), ("data_exame", "date"),
            ("preenchimento", "jsonb"), ("conteudo", "jsonb"),
            ("exportado_em", DataHora), ("criado_em", DataHora), ("atualizado_em", DataHora),
        ],
        ["usuarios"] =
        [
            ("id", "uuid"), ("email", Texto), ("senha_hash", Texto), ("nome", Texto), ("ativo", "boolean"),
            ("criado_em", DataHora),
        ],
    };

    [Fact]
    public async Task CriaAsTresTabelas()
    {
        var tabelas = await banco.ConsultarAsync("""
            SELECT table_name FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name <> '__EFMigrationsHistory'
            ORDER BY table_name
            """);

        Assert.Equal(["laudos", "tipos_exame", "usuarios"], tabelas.Select(t => t[0]));
    }

    [Theory]
    [InlineData("tipos_exame")]
    [InlineData("laudos")]
    [InlineData("usuarios")]
    public async Task ColunasTemNomeETipoDoModeloESoAExportacaoEhOpcional(string tabela)
    {
        var colunas = await banco.ConsultarAsync($"""
            SELECT column_name, data_type, is_nullable FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = '{tabela}'
            """);

        var esperado = ColunasEsperadas[tabela].Select(c =>
            (c.Coluna, c.Tipo, c.Coluna == "exportado_em" ? "YES" : "NO")).OrderBy(c => c.Coluna);
        var obtido = colunas.Select(c => (c[0], c[1], c[2])).OrderBy(c => c.Item1);
        Assert.Equal(esperado, obtido);
    }

    [Theory]
    [InlineData("tipos_exame")]
    [InlineData("laudos")]
    [InlineData("usuarios")]
    public async Task ChavePrimariaEhId(string tabela)
    {
        var chave = await banco.ConsultarAsync($"""
            SELECT a.attname FROM pg_index i
            JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
            WHERE i.indrelid = 'public.{tabela}'::regclass AND i.indisprimary
            """);

        Assert.Equal(["id"], chave.Select(c => c[0]));
    }

    [Theory]
    [InlineData("tipos_exame", "identificador")]
    [InlineData("usuarios", "email")]
    public async Task ColunaTemRestricaoDeUnicidade(string tabela, string coluna)
    {
        // Só índices únicos de coluna única que não são a chave primária.
        var unicas = await banco.ConsultarAsync($"""
            SELECT a.attname FROM pg_index i
            JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
            WHERE i.indrelid = 'public.{tabela}'::regclass AND i.indisunique AND NOT i.indisprimary
              AND i.indnatts = 1
            """);

        Assert.Equal([coluna], unicas.Select(u => u[0]));
    }

    [Fact]
    public async Task LaudosReferenciaTiposExameEUsuariosSemExclusaoEmCascata()
    {
        // confdeltype 'r' = ON DELETE RESTRICT.
        var chaves = await banco.ConsultarAsync("""
            SELECT a.attname, c.confrelid::regclass::text, af.attname, c.confdeltype
            FROM pg_constraint c
            JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
            JOIN pg_attribute af ON af.attrelid = c.confrelid AND af.attnum = c.confkey[1]
            WHERE c.conrelid = 'public.laudos'::regclass AND c.contype = 'f'
            ORDER BY a.attname
            """);

        Assert.Equal(
            [["tipo_exame_id", "tipos_exame", "id", "r"], ["usuario_id", "usuarios", "id", "r"]],
            chaves);
    }
}
