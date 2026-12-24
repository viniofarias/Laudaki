using System.ComponentModel.DataAnnotations;

namespace Laudaki.Api.Acesso.Dtos;

// Classe, e não record: o ToString() gerado para um record incluiria a senha.
public class LoginDto
{
    [Required]
    public required string Email { get; init; }

    [Required]
    public required string Senha { get; init; }
}
