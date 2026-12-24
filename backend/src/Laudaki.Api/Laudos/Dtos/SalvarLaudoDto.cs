using System.Text.Json;

namespace Laudaki.Api.Laudos.Dtos;

// Classe, e não record: o ToString() gerado para um record incluiria os dados do paciente.
// Tudo é opcional aqui; quem recusa o que falta é a ValidacaoLaudo, com mensagens próprias.
public class SalvarLaudoDto
{
    public string? TipoExame { get; init; }
    public int? VersaoTemplate { get; init; }
    public string? NomePaciente { get; init; }
    public DateOnly? DataNascimento { get; init; }
    public DateOnly? DataExame { get; init; }
    public JsonElement? Preenchimento { get; init; }
    public JsonElement? Conteudo { get; init; }
}
