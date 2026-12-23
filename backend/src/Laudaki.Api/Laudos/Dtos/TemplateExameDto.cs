using System.Text.Json.Nodes;

namespace Laudaki.Api.Laudos.Dtos;

// O template sai como foi gravado, sem classes para o conteúdo: o formato é do motor, no frontend.
public record TemplateExameDto(int Versao, JsonNode Template);
