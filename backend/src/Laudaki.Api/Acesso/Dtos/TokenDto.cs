namespace Laudaki.Api.Acesso.Dtos;

// Classe, e não record: o ToString() gerado para um record incluiria o token.
public class TokenDto
{
    public required string Token { get; init; }
}
