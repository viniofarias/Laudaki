using Laudaki.Api.Acesso.Entities;
using Laudaki.Api.Laudos.Entities;
using Microsoft.EntityFrameworkCore;

namespace Laudaki.Api.Dados;

// Mapeamento conforme docs/MODELO_DE_DADOS.md.
public class LaudakiDbContext(DbContextOptions<LaudakiDbContext> options) : DbContext(options)
{
    public DbSet<TipoExame> TiposExame => Set<TipoExame>();
    public DbSet<Laudo> Laudos => Set<Laudo>();
    public DbSet<Usuario> Usuarios => Set<Usuario>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Busca de laudos pelo nome do paciente sem diferenciar acentos.
        modelBuilder.HasPostgresExtension("unaccent");

        modelBuilder.Entity<TipoExame>(e =>
        {
            e.ToTable("tipos_exame");
            e.HasKey(t => t.Id);
            e.Property(t => t.Id).HasColumnName("id");
            e.Property(t => t.Identificador).HasColumnName("identificador");
            e.HasIndex(t => t.Identificador).IsUnique();
            e.Property(t => t.Template).HasColumnName("template").HasColumnType("jsonb");
            e.Property(t => t.Versao).HasColumnName("versao");
            e.Property(t => t.CriadoEm).HasColumnName("criado_em");
            e.Property(t => t.AtualizadoEm).HasColumnName("atualizado_em");
        });

        modelBuilder.Entity<Usuario>(e =>
        {
            e.ToTable("usuarios");
            e.HasKey(u => u.Id);
            // Gerado no banco porque os usuários entram por carga manual.
            e.Property(u => u.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
            e.Property(u => u.Email).HasColumnName("email");
            e.HasIndex(u => u.Email).IsUnique();
            e.Property(u => u.SenhaHash).HasColumnName("senha_hash");
            e.Property(u => u.Nome).HasColumnName("nome");
            e.Property(u => u.Ativo).HasColumnName("ativo");
            e.Property(u => u.CriadoEm).HasColumnName("criado_em");
        });

        modelBuilder.Entity<Laudo>(e =>
        {
            e.ToTable("laudos");
            e.HasKey(l => l.Id);
            e.Property(l => l.Id).HasColumnName("id");
            e.Property(l => l.TipoExameId).HasColumnName("tipo_exame_id");
            e.Property(l => l.VersaoTemplate).HasColumnName("versao_template");
            e.Property(l => l.UsuarioId).HasColumnName("usuario_id");
            e.Property(l => l.NomePaciente).HasColumnName("nome_paciente");
            e.Property(l => l.DataNascimento).HasColumnName("data_nascimento");
            e.Property(l => l.DataExame).HasColumnName("data_exame");
            e.Property(l => l.Preenchimento).HasColumnName("preenchimento").HasColumnType("jsonb");
            e.Property(l => l.Conteudo).HasColumnName("conteudo").HasColumnType("jsonb");
            // Token de concorrência: a gravação falha se o laudo foi exportado depois de lido.
            e.Property(l => l.ExportadoEm).HasColumnName("exportado_em").IsConcurrencyToken();
            e.Property(l => l.CriadoEm).HasColumnName("criado_em");
            e.Property(l => l.AtualizadoEm).HasColumnName("atualizado_em");

            // Restrict: apagar tipo de exame ou usuário não pode apagar laudos em silêncio.
            e.HasOne(l => l.TipoExame).WithMany().HasForeignKey(l => l.TipoExameId)
                .OnDelete(DeleteBehavior.Restrict);
            e.HasOne(l => l.Usuario).WithMany().HasForeignKey(l => l.UsuarioId)
                .OnDelete(DeleteBehavior.Restrict);
        });
    }
}
