namespace Laudaki.Api.Laudos.Services;

// Sem PDF, o laudo ainda não foi exportado.
public record ResultadoPdf(byte[]? Pdf);
