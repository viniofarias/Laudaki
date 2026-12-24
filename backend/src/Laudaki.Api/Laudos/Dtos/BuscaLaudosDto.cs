namespace Laudaki.Api.Laudos.Dtos;

// Classe, e não record: o ToString() gerado para um record incluiria os dados do paciente.
// Filtro ausente não restringe; os informados precisam ser todos atendidos.
public class BuscaLaudosDto
{
    public int Pagina { get; init; } = 1;
    public long? Numero { get; init; }
    public string? NomePaciente { get; init; }
    public DateOnly? DataNascimento { get; init; }
    public DateOnly? DataExame { get; init; }
}
