namespace Laudaki.Api.Laudos.Services;

public interface ICargaTemplates
{
    Task CarregarDiretorioAsync(string caminho);
    Task CarregarAsync(string json);
}
