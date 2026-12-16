using System.Text.Json.Nodes;
using System.Text.Json;
using Laudaki.Api.Laudos.Entities;
using Laudaki.Api.Laudos.Repositories;

namespace Laudaki.Api.Laudos.Services;

// Carga repetível dos templates, conforme docs/MODELO_DE_DADOS.md (seção 3.2).
public class CargaTemplates(ITiposExameRepository repositorio, ILogger<CargaTemplates> logger) : ICargaTemplates
{
    public async Task CarregarDiretorioAsync(string caminho)
    {
        foreach (var arquivo in Directory.GetFiles(caminho, "*.json").Order(StringComparer.Ordinal))
        {
            try
            {
                await CarregarAsync(await File.ReadAllTextAsync(arquivo));
            }
            catch (InvalidOperationException e)
            {
                throw new InvalidOperationException($"{Path.GetFileName(arquivo)}: {e.Message}", e);
            }
        }
    }

    public async Task CarregarAsync(string json)
    {
        var template = Validar(json);
        var identificador = template["identificador"]!.GetValue<string>();
        var existente = await repositorio.BuscarPorIdentificadorAsync(identificador);
        var agora = DateTime.UtcNow;

        if (existente is null)
        {
            repositorio.Adicionar(new TipoExame
            {
                Identificador = identificador,
                Template = json,
                Versao = 1,
                CriadoEm = agora,
                AtualizadoEm = agora,
            });
            logger.LogInformation("Template {Identificador} criado na versão 1.", identificador);
        }
        // Compara o conteúdo, não o texto: o jsonb não preserva formatação nem ordem das chaves.
        else if (!JsonNode.DeepEquals(JsonNode.Parse(existente.Template), template))
        {
            existente.Template = json;
            existente.Versao++;
            existente.AtualizadoEm = agora;
            logger.LogInformation("Template {Identificador} atualizado para a versão {Versao}.",
                identificador, existente.Versao);
        }
        else
        {
            logger.LogInformation("Template {Identificador} sem alterações (versão {Versao}).",
                identificador, existente.Versao);
            return;
        }

        await repositorio.SalvarAsync();
    }

    private static JsonObject Validar(string json)
    {
        JsonNode? raiz;
        try
        {
            raiz = JsonNode.Parse(json);
        }
        catch (JsonException e)
        {
            throw new InvalidOperationException($"Template inválido: JSON malformado. {e.Message}", e);
        }

        if (raiz is not JsonObject template)
        {
            throw new InvalidOperationException("Template inválido: a raiz deve ser um objeto JSON.");
        }

        foreach (var campo in new[] { "identificador", "nome", "descricao" })
        {
            if (!TemTexto(template, campo))
            {
                throw new InvalidOperationException($"Template inválido: falta o campo obrigatório '{campo}'.");
            }
        }

        if (template["estruturas_anatomicas"] is not JsonArray estruturas)
        {
            throw new InvalidOperationException(
                "Template inválido: falta o campo obrigatório 'estruturas_anatomicas' (lista).");
        }

        for (var i = 0; i < estruturas.Count; i++)
        {
            foreach (var campo in new[] { "identificador", "nome" })
            {
                if (estruturas[i] is not JsonObject estrutura || !TemTexto(estrutura, campo))
                {
                    throw new InvalidOperationException(
                        $"Template inválido: a estrutura anatômica {i + 1} não tem '{campo}'.");
                }
            }
        }

        return template;
    }

    private static bool TemTexto(JsonObject objeto, string campo) =>
        objeto[campo] is JsonValue valor && valor.TryGetValue<string>(out var texto) && texto.Trim() != "";
}
