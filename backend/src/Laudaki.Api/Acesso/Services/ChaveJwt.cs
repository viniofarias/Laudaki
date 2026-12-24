using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace Laudaki.Api.Acesso.Services;

// Chave única para emitir e validar os tokens, lida da configuração `Jwt:Chave`.
public class ChaveJwt
{
    private const int TamanhoMinimoEmBytes = 32; // exigido pelo HMAC-SHA256

    public SymmetricSecurityKey Chave { get; }

    public ChaveJwt(IConfiguration configuracao)
    {
        var bytes = Encoding.UTF8.GetBytes(configuracao["Jwt:Chave"] ?? "");
        if (bytes.Length < TamanhoMinimoEmBytes)
        {
            throw new InvalidOperationException(
                $"Configure 'Jwt:Chave' com pelo menos {TamanhoMinimoEmBytes} bytes.");
        }

        Chave = new SymmetricSecurityKey(bytes);
    }
}
