using Laudaki.Api.Laudos.Entities;

namespace Laudaki.Api.Laudos.Services;

public interface IPdfLaudo
{
    // `null` indica texto com caractere que não existe na fonte do PDF, como um emoji.
    byte[]? Gerar(Laudo laudo);
}
