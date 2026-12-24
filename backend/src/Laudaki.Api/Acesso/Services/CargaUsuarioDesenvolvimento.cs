using Laudaki.Api.Acesso.Entities;
using Laudaki.Api.Acesso.Repositories;
using Microsoft.AspNetCore.Identity;

namespace Laudaki.Api.Acesso.Services;

// Carga manual de desenvolvimento, conforme docs/MODELO_DE_DADOS.md (seção 3.3). Repetível: o usuário
// existente, localizado pelo e-mail, recebe o nome e a senha da configuração.
public class CargaUsuarioDesenvolvimento(
    IUsuariosRepository repositorio,
    IPasswordHasher<Usuario> hasher,
    IConfiguration configuracao,
    ILogger<CargaUsuarioDesenvolvimento> logger) : ICargaUsuarioDesenvolvimento
{
    public async Task CarregarAsync()
    {
        var email = Ler("Email");
        var senha = Ler("Senha");
        var nome = Ler("Nome");

        var usuario = await repositorio.BuscarPorEmailAsync(email);
        if (usuario is null)
        {
            usuario = new Usuario
            {
                Email = email,
                SenhaHash = "",
                Nome = nome,
                Ativo = true,
                CriadoEm = DateTime.UtcNow,
            };
            usuario.SenhaHash = hasher.HashPassword(usuario, senha);
            repositorio.Adicionar(usuario);
        }
        else
        {
            usuario.Nome = nome;
            if (hasher.VerifyHashedPassword(usuario, usuario.SenhaHash, senha) == PasswordVerificationResult.Failed)
            {
                usuario.SenhaHash = hasher.HashPassword(usuario, senha);
            }
        }

        await repositorio.SalvarAsync();
        logger.LogInformation("Usuário de desenvolvimento carregado.");
    }

    private string Ler(string campo)
    {
        var valor = configuracao[$"UsuarioDesenvolvimento:{campo}"];
        return string.IsNullOrWhiteSpace(valor)
            ? throw new InvalidOperationException($"Configure 'UsuarioDesenvolvimento:{campo}'.")
            : valor;
    }
}
