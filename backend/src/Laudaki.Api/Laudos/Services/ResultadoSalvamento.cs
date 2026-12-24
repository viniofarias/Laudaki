namespace Laudaki.Api.Laudos.Services;

// Com erros, nada foi gravado e o número não tem valor.
public record ResultadoSalvamento(long Numero, Dictionary<string, string[]> Erros);
