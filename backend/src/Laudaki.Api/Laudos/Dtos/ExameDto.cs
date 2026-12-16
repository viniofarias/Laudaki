namespace Laudaki.Api.Laudos.Dtos;

// Mesmo formato do tipo `Exame` do frontend (frontend/src/app/exames/exames.ts).
public record ExameDto(string Identificador, string Nome, string Descricao, IReadOnlyList<EstruturaAnatomicaDto> Estruturas);
