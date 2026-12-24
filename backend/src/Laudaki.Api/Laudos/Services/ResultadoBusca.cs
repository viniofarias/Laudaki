using Laudaki.Api.Laudos.Dtos;

namespace Laudaki.Api.Laudos.Services;

// Com erros, nada foi consultado e a página é nula.
public record ResultadoBusca(PaginaLaudosDto? Pagina, Dictionary<string, string[]> Erros);
