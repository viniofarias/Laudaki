using System.Text.Json.Nodes;
using Laudaki.Api.Laudos.Dtos;
using Laudaki.Api.Laudos.Entities;
using Laudaki.Api.Laudos.Repositories;

namespace Laudaki.Api.Laudos.Services;

public class LaudosService(ILaudosRepository laudos, ITiposExameRepository tiposExame, IExamesService exames,
    IPdfLaudo pdf) : ILaudosService
{
    public const int LaudosPorPagina = 20;

    public async Task<ResultadoBusca> BuscarAsync(BuscaLaudosDto busca, Guid usuarioId)
    {
        var erros = ValidacaoBuscaLaudos.Validar(busca);
        if (erros.Count > 0)
        {
            return new ResultadoBusca(null, erros);
        }

        var (encontrados, total) = await laudos.ListarAsync(busca, usuarioId, LaudosPorPagina);
        // O nome do exame só existe dentro do template.
        var nomes = (await exames.ListarAsync()).ToDictionary(e => e.Identificador, e => e.Nome);
        var listados = encontrados.Select(l => new LaudoListadoDto
        {
            Numero = l.Id,
            NomePaciente = l.NomePaciente,
            DataNascimento = l.DataNascimento,
            DataExame = l.DataExame,
            TipoExame = nomes[l.IdentificadorExame],
            AtualizadoEm = l.AtualizadoEm,
            Exportado = l.Exportado,
        }).ToList();
        var totalPaginas = (int)Math.Ceiling(total / (double)LaudosPorPagina);
        return new ResultadoBusca(new PaginaLaudosDto(listados, total, totalPaginas), []);
    }

    public async Task<LaudoDto?> ConsultarAsync(long numero, Guid usuarioId)
    {
        var laudo = await laudos.BuscarAsync(numero, usuarioId);
        return laudo is null
            ? null
            : new LaudoDto
            {
                Numero = laudo.Id,
                TipoExame = laudo.TipoExame!.Identificador,
                VersaoTemplate = laudo.VersaoTemplate,
                NomePaciente = laudo.NomePaciente,
                DataNascimento = laudo.DataNascimento,
                DataExame = laudo.DataExame,
                Preenchimento = JsonNode.Parse(laudo.Preenchimento)!,
                Conteudo = JsonNode.Parse(laudo.Conteudo)!,
                AtualizadoEm = laudo.AtualizadoEm,
                Exportado = laudo.ExportadoEm is not null,
            };
    }

    public async Task<ResultadoSalvamento> CriarAsync(SalvarLaudoDto dados, Guid usuarioId)
    {
        var erros = ValidacaoLaudo.Validar(dados);
        if (erros.Count > 0)
        {
            return new ResultadoSalvamento(0, erros);
        }

        var tipoExame = await tiposExame.BuscarPorIdentificadorAsync(dados.TipoExame!);
        if (tipoExame is null)
        {
            return Recusar("tipoExame", "Tipo de exame inexistente.");
        }

        // Aceita versão anterior: o template pode ter sido atualizado com a tela já aberta.
        if (dados.VersaoTemplate < 1 || dados.VersaoTemplate > tipoExame.Versao)
        {
            return Recusar("versaoTemplate", "Versão do template inexistente.");
        }

        var agora = DateTime.UtcNow;
        var laudo = new Laudo
        {
            TipoExameId = tipoExame.Id,
            VersaoTemplate = dados.VersaoTemplate!.Value,
            UsuarioId = usuarioId,
            NomePaciente = "",
            Preenchimento = "",
            Conteudo = "",
            CriadoEm = agora,
        };
        Preencher(laudo, dados, agora);
        laudos.Adicionar(laudo);
        await laudos.SalvarAsync();
        return new ResultadoSalvamento(laudo.Id, []);
    }

    public async Task<ResultadoSalvamento?> AtualizarAsync(long numero, SalvarLaudoDto dados, Guid usuarioId)
    {
        var laudo = await laudos.BuscarAsync(numero, usuarioId);
        if (laudo is null)
        {
            return null;
        }

        if (RecusarAlteracao(laudo, dados) is { } recusa)
        {
            return recusa;
        }

        Preencher(laudo, dados, DateTime.UtcNow);
        return await GravarAsync(laudo);
    }

    public async Task<ResultadoSalvamento?> ExportarAsync(long numero, SalvarLaudoDto dados, Guid usuarioId)
    {
        var laudo = await laudos.BuscarAsync(numero, usuarioId);
        if (laudo is null)
        {
            return null;
        }

        if (RecusarAlteracao(laudo, dados) is { } recusa)
        {
            return recusa;
        }

        var agora = DateTime.UtcNow;
        Preencher(laudo, dados, agora);
        laudo.ExportadoEm = agora;
        if (LinhasDoLaudo.TemMarcacaoPendente(laudo.Conteudo))
        {
            return Recusar("conteudo", "O texto tem marcações não preenchidas.");
        }

        // Antes de gravar: um laudo que não vira PDF não pode ser encerrado.
        if (pdf.Gerar(laudo) is null)
        {
            return Recusar("conteudo", "O texto ou o nome do paciente tem caracteres que o PDF não aceita.");
        }

        return await GravarAsync(laudo);
    }

    public async Task<ResultadoPdf?> GerarPdfAsync(long numero, Guid usuarioId)
    {
        var laudo = await laudos.BuscarAsync(numero, usuarioId);
        if (laudo is null)
        {
            return null;
        }

        if (laudo.ExportadoEm is null)
        {
            return new ResultadoPdf(null);
        }

        return new ResultadoPdf(pdf.Gerar(laudo)
            ?? throw new InvalidOperationException($"O PDF do laudo {numero} não pôde ser gerado."));
    }

    public Task<bool> ExcluirAsync(long numero, Guid usuarioId) => laudos.ExcluirAsync(numero, usuarioId);

    private static ResultadoSalvamento? RecusarAlteracao(Laudo laudo, SalvarLaudoDto dados)
    {
        if (laudo.ExportadoEm is not null)
        {
            return JaExportado();
        }

        var erros = ValidacaoLaudo.Validar(dados);
        if (erros.Count > 0)
        {
            return new ResultadoSalvamento(0, erros);
        }

        // O preenchimento só faz sentido com o template em que foi feito.
        if (dados.TipoExame != laudo.TipoExame!.Identificador)
        {
            return Recusar("tipoExame", "O tipo de exame não é o do laudo salvo.");
        }

        if (dados.VersaoTemplate != laudo.VersaoTemplate)
        {
            return Recusar("versaoTemplate", "A versão do template não é a do laudo salvo.");
        }

        return null;
    }

    // `null` se o laudo foi excluído por outra requisição depois de lido.
    private async Task<ResultadoSalvamento?> GravarAsync(Laudo laudo)
    {
        if (await laudos.SalvarAsync())
        {
            return new ResultadoSalvamento(laudo.Id, []);
        }

        return await laudos.ExisteAsync(laudo.Id, laudo.UsuarioId) ? JaExportado() : null;
    }

    private static ResultadoSalvamento JaExportado() => new(0, [], JaExportado: true);

    private static void Preencher(Laudo laudo, SalvarLaudoDto dados, DateTime agora)
    {
        laudo.NomePaciente = dados.NomePaciente!.Trim();
        laudo.DataNascimento = dados.DataNascimento!.Value;
        laudo.DataExame = dados.DataExame!.Value;
        laudo.Preenchimento = dados.Preenchimento!.Value.GetRawText();
        laudo.Conteudo = dados.Conteudo!.Value.GetRawText();
        laudo.AtualizadoEm = agora;
    }

    private static ResultadoSalvamento Recusar(string campo, string mensagem) =>
        new(0, new Dictionary<string, string[]> { [campo] = [mensagem] });
}
