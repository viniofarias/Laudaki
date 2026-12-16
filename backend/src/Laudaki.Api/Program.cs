using Laudaki.Api.Dados;
using Laudaki.Api.Laudos.Repositories;
using Laudaki.Api.Laudos.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddDbContext<LaudakiDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Laudaki")));
builder.Services.AddScoped<ITiposExameRepository, TiposExameRepository>();
builder.Services.AddScoped<ICargaTemplates, CargaTemplates>();
builder.Services.AddScoped<IExamesService, ExamesService>();
builder.Services.AddControllers();
builder.Services.AddProblemDetails();

var app = builder.Build();

// Em desenvolvimento, as migrações pendentes e a carga dos templates são aplicadas ao subir.
// Produção ainda não definida.
if (app.Environment.IsDevelopment())
{
    using var escopo = app.Services.CreateScope();
    escopo.ServiceProvider.GetRequiredService<LaudakiDbContext>().Database.Migrate();
    try
    {
        await escopo.ServiceProvider.GetRequiredService<ICargaTemplates>()
            .CarregarDiretorioAsync(Path.Combine(AppContext.BaseDirectory, "Laudos", "Templates"));
    }
    catch (InvalidOperationException e)
    {
        // A API não sobe com template inválido: os laudos dependem dele.
        app.Logger.LogCritical(e, "Falha na carga dos templates: {Mensagem}", e.Message);
        return 1;
    }
}
else
{
    // Fora de Development: erro não tratado vira 500 em ProblemDetails, sem detalhes internos, e é registrado no log.
    // Em Development vale a página de exceção do ASP.NET, com o stack trace.
    app.UseExceptionHandler();
}

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapControllers();

app.Run();
return 0;

// Exposto para o WebApplicationFactory dos testes de integração.
public partial class Program;
