using System.Text.Json.Nodes;

namespace Laudaki.Api.Laudos.Dtos;

// Classe, e não record: o ToString() gerado para um record incluiria os dados do paciente.
public class LaudoDto
{
    public required long Numero { get; init; }

    // Identificador, e não o nome de exibição: é com ele que o frontend busca o template.
    public required string TipoExame { get; init; }
    public required int VersaoTemplate { get; init; }
    public required string NomePaciente { get; init; }
    public required DateOnly DataNascimento { get; init; }
    public required DateOnly DataExame { get; init; }
    public required JsonNode Preenchimento { get; init; }
    public required JsonNode Conteudo { get; init; }
    public required DateTime AtualizadoEm { get; init; }
    public required bool Exportado { get; init; }
}
