using System.Text.Json;
using System.Text.RegularExpressions;
using Laudaki.Api.Laudos.Dtos;

namespace Laudaki.Api.Laudos.Services;

// Tudo o que não depende do banco. As mensagens nunca repetem o valor recebido: são dados de paciente.
public static partial class ValidacaoLaudo
{
    private const int TamanhoMaximoNome = 200;
    private const int TamanhoMaximoConteudo = 200_000;
    private const int TamanhoMaximoPreenchimento = 100_000;

    public static Dictionary<string, string[]> Validar(SalvarLaudoDto dados)
    {
        var erros = new Dictionary<string, string[]>();

        if (dados.TipoExame is null || !FormatoIdentificador().IsMatch(dados.TipoExame))
        {
            erros["tipoExame"] = ["Informe um tipo de exame válido."];
        }

        if (dados.VersaoTemplate is null)
        {
            erros["versaoTemplate"] = ["Informe a versão do template."];
        }

        if (string.IsNullOrWhiteSpace(dados.NomePaciente))
        {
            erros["nomePaciente"] = ["Informe o nome do paciente."];
        }
        else if (dados.NomePaciente.Trim().Length > TamanhoMaximoNome)
        {
            erros["nomePaciente"] = [$"O nome do paciente deve ter até {TamanhoMaximoNome} caracteres."];
        }
        else if (dados.NomePaciente.Contains('\0'))
        {
            erros["nomePaciente"] = ["O nome do paciente tem caracteres inválidos."];
        }

        if (dados.DataNascimento is null)
        {
            erros["dataNascimento"] = ["Informe a data de nascimento."];
        }
        else if (dados.DataNascimento > dados.DataExame)
        {
            erros["dataNascimento"] = ["A data de nascimento não pode ser posterior à data do exame."];
        }

        if (dados.DataExame is null)
        {
            erros["dataExame"] = ["Informe a data do exame."];
        }

        ValidarJson(erros, "preenchimento", dados.Preenchimento, TamanhoMaximoPreenchimento, PreenchimentoValido);
        ValidarJson(erros, "conteudo", dados.Conteudo, TamanhoMaximoConteudo, ConteudoValido);
        return erros;
    }

    private static void ValidarJson(Dictionary<string, string[]> erros, string campo, JsonElement? valor,
        int tamanhoMaximo, Func<JsonElement, bool> formatoValido)
    {
        if (valor is not { } json)
        {
            erros[campo] = ["Campo obrigatório."];
        }
        else if (json.GetRawText().Length > tamanhoMaximo)
        {
            erros[campo] = ["O campo excede o tamanho máximo."];
        }
        else if (!TextosGravaveis(json) || !formatoValido(json))
        {
            erros[campo] = ["O campo tem conteúdo não permitido."];
        }
    }

    // O jsonb recusa o caractere nulo e o Unicode incompleto; sem isto, a gravação falharia com erro 500.
    private static bool TextosGravaveis(JsonElement json)
    {
        try
        {
            return json.ValueKind switch
            {
                JsonValueKind.String => !json.GetString()!.Contains('\0'),
                JsonValueKind.Array => json.EnumerateArray().All(TextosGravaveis),
                JsonValueKind.Object => json.EnumerateObject()
                    .All(p => !p.Name.Contains('\0') && TextosGravaveis(p.Value)),
                _ => true,
            };
        }
        catch (InvalidOperationException)
        {
            return false;
        }
    }

    // estrutura anatômica → campo → { opcoes, placeholders }. As escolhas em si só o motor interpreta.
    private static bool PreenchimentoValido(JsonElement preenchimento) =>
        ObjetoCom(preenchimento, estrutura => ObjetoCom(estrutura.Value, campo => ObjetoCom(campo.Value, p =>
            p.Name switch
            {
                "opcoes" => p.Value.ValueKind == JsonValueKind.Object,
                "placeholders" => p.Value.ValueKind == JsonValueKind.Array,
                _ => false,
            })));

    private static bool ConteudoValido(JsonElement conteudo) =>
        ObjetoCom(conteudo, p => p.Name == "ops" && p.Value.ValueKind == JsonValueKind.Array
            && p.Value.EnumerateArray().All(OperacaoValida))
        && conteudo.TryGetProperty("ops", out _);

    // Só inserção de texto: imagem e outros objetos do Quill têm `insert` que não é texto.
    private static bool OperacaoValida(JsonElement operacao) =>
        ObjetoCom(operacao, p => p.Name switch
        {
            "insert" => p.Value.ValueKind == JsonValueKind.String,
            "attributes" => ObjetoCom(p.Value, FormatoValido),
            _ => false,
        })
        && operacao.TryGetProperty("insert", out _);

    // Os formatos registrados no editor (frontend/src/app/exames/[identificador]/quill.ts).
    private static bool FormatoValido(JsonProperty formato) => formato.Name switch
    {
        "bold" or "italic" or "underline" => formato.Value.ValueKind == JsonValueKind.True,
        "header" => formato.Value.ValueKind == JsonValueKind.Number
            && formato.Value.TryGetInt32(out var nivel) && nivel is >= 1 and <= 6,
        "list" => Texto(formato) is "ordered" or "bullet" or "checked" or "unchecked",
        "align" => Texto(formato) is "center" or "right" or "justify",
        "trecho" => Texto(formato) is { } trecho && FormatoTrecho().IsMatch(trecho),
        _ => false,
    };

    private static string? Texto(JsonProperty propriedade) =>
        propriedade.Value.ValueKind == JsonValueKind.String ? propriedade.Value.GetString() : null;

    private static bool ObjetoCom(JsonElement json, Func<JsonProperty, bool> propriedadeValida) =>
        json.ValueKind == JsonValueKind.Object && json.EnumerateObject().All(propriedadeValida);

    [GeneratedRegex(@"\A[a-z0-9_]+\z")]
    private static partial Regex FormatoIdentificador();

    [GeneratedRegex(@"\A(opiniao_padrao|(analise|opiniao):[a-z0-9_]+)\z")]
    private static partial Regex FormatoTrecho();
}
