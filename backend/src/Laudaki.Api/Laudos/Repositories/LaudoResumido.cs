namespace Laudaki.Api.Laudos.Repositories;

// Só o que a lista mostra: o conteúdo e o preenchimento nem são lidos do banco.
public class LaudoResumido
{
    public required long Id { get; init; }
    public required string NomePaciente { get; init; }
    public required DateOnly DataNascimento { get; init; }
    public required DateOnly DataExame { get; init; }
    public required string IdentificadorExame { get; init; }
    public required DateTime AtualizadoEm { get; init; }
    public required bool Exportado { get; init; }
}
