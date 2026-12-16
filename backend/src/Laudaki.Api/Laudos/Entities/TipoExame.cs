namespace Laudaki.Api.Laudos.Entities;

public class TipoExame
{
    public int Id { get; set; }
    public required string Identificador { get; set; }

    // O backend não interpreta o template: guarda o JSON como veio.
    public required string Template { get; set; }
    public int Versao { get; set; }
    public DateTime CriadoEm { get; set; }
    public DateTime AtualizadoEm { get; set; }
}
