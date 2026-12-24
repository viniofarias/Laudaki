namespace Laudaki.Api.Laudos.Services;

// Com erros ou com o laudo já exportado, nada foi gravado e o número não tem valor.
public record ResultadoSalvamento(long Numero, Dictionary<string, string[]> Erros, bool JaExportado = false);
