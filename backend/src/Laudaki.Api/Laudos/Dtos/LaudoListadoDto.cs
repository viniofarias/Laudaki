namespace Laudaki.Api.Laudos.Dtos;

// Classe, e não record: o ToString() gerado para um record incluiria os dados do paciente.
public class LaudoListadoDto
{
    public required long Numero { get; init; }
    public required string NomePaciente { get; init; }
    public required DateOnly DataNascimento { get; init; }
    public required DateOnly DataExame { get; init; }

    // Nome de exibição, e não o identificador.
    public required string TipoExame { get; init; }
    public required DateTime AtualizadoEm { get; init; }
    public required bool Exportado { get; init; }
}
