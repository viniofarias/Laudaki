using Laudaki.Api.Laudos.Dtos;

namespace Laudaki.Api.Laudos.Services;

// As mensagens nunca repetem o valor recebido: são dados de paciente.
public static class ValidacaoBuscaLaudos
{
    // Acima disto, o deslocamento da consulta não cabe em um inteiro.
    private const int PaginaMaxima = int.MaxValue / LaudosService.LaudosPorPagina;

    public static Dictionary<string, string[]> Validar(BuscaLaudosDto busca)
    {
        var erros = new Dictionary<string, string[]>();

        if (busca.Pagina is < 1 or > PaginaMaxima)
        {
            erros["pagina"] = ["Informe uma página válida."];
        }

        if (busca.Numero < 1)
        {
            erros["numero"] = ["Informe um número de laudo válido."];
        }

        if (busca.NomePaciente?.Trim().Length > ValidacaoLaudo.TamanhoMaximoNome)
        {
            erros["nomePaciente"] = [$"O nome do paciente deve ter até {ValidacaoLaudo.TamanhoMaximoNome} caracteres."];
        }
        else if (busca.NomePaciente?.Contains('\0') == true)
        {
            erros["nomePaciente"] = ["O nome do paciente tem caracteres inválidos."];
        }

        return erros;
    }
}
