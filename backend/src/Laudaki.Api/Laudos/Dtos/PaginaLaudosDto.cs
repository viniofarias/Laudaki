namespace Laudaki.Api.Laudos.Dtos;

public record PaginaLaudosDto(IReadOnlyList<LaudoListadoDto> Laudos, int Total, int TotalPaginas);
