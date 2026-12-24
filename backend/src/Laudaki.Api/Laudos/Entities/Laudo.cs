using Laudaki.Api.Acesso.Entities;

namespace Laudaki.Api.Laudos.Entities;

public class Laudo
{
    public long Id { get; set; }
    public int TipoExameId { get; set; }
    public TipoExame? TipoExame { get; set; }
    public int VersaoTemplate { get; set; }
    public Guid UsuarioId { get; set; }
    public Usuario? Usuario { get; set; }
    public required string NomePaciente { get; set; }
    public DateOnly DataNascimento { get; set; }
    public DateOnly DataExame { get; set; }
    public required string Preenchimento { get; set; }

    // Texto inteiro do editor, no formato Delta do Quill.
    public required string Conteudo { get; set; }

    // Preenchido, o laudo não pode mais ser alterado.
    public DateTime? ExportadoEm { get; set; }
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }
}
