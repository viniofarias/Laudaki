using System.Text.Json.Nodes;
using Laudaki.Api.Laudos.Dtos;
using Laudaki.Api.Laudos.Entities;
using Laudaki.Api.Laudos.Repositories;

namespace Laudaki.Api.Laudos.Services;

public class ExamesService(ITiposExameRepository repositorio) : IExamesService
{
    public async Task<List<ExameDto>> ListarAsync()
    {
        var tiposExame = await repositorio.ListarAsync();
        return tiposExame
            .Select(ParaExame)
            .OrderBy(e => e.Nome, StringComparer.InvariantCulture)
            .ToList();
    }

    public async Task<TemplateExameDto?> BuscarTemplateAsync(string identificador)
    {
        var tipoExame = await repositorio.BuscarPorIdentificadorAsync(identificador);
        if (tipoExame is null)
        {
            return null;
        }

        // Só pela validação: template inválido gera o mesmo erro da listagem.
        _ = ParaExame(tipoExame);
        return new TemplateExameDto(tipoExame.Versao, JsonNode.Parse(tipoExame.Template)!);
    }

    // Lê só os campos de exibição; o resto do template é do motor, no frontend.
    // A carga já valida esses campos, mas o banco pode ter sido alterado por fora: o erro diz qual template corrigir.
    private static ExameDto ParaExame(TipoExame tipoExame)
    {
        var template = JsonNode.Parse(tipoExame.Template);
        if (template?["estruturas_anatomicas"] is not JsonArray estruturas)
        {
            throw TemplateInvalido(tipoExame, "falta 'estruturas_anatomicas'");
        }

        return new ExameDto(
            Texto(tipoExame, template, "identificador"),
            Texto(tipoExame, template, "nome"),
            Texto(tipoExame, template, "descricao"),
            estruturas.Select((e, i) => new EstruturaAnatomicaDto(
                Texto(tipoExame, e, "identificador", i), Texto(tipoExame, e, "nome", i))).ToList());
    }

    private static string Texto(TipoExame tipoExame, JsonNode? no, string campo, int? estrutura = null)
    {
        if (no?[campo] is JsonValue valor && valor.TryGetValue<string>(out var texto))
        {
            return texto;
        }

        throw TemplateInvalido(tipoExame,
            estrutura is null ? $"falta '{campo}'" : $"a estrutura anatômica {estrutura + 1} não tem '{campo}'");
    }

    private static InvalidOperationException TemplateInvalido(TipoExame tipoExame, string problema) =>
        new($"Template '{tipoExame.Identificador}' armazenado está inválido: {problema}.");
}
