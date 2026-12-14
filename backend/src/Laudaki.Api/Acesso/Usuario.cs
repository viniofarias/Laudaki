namespace Laudaki.Api.Acesso;

public class Usuario
{
    public Guid Id { get; set; }
    public required string Email { get; set; }
    public required string SenhaHash { get; set; }
    public required string Nome { get; set; }
    public bool Ativo { get; set; }
    public DateTime CriadoEm { get; set; }
}
