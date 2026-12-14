using Laudaki.Api.Dados;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddDbContext<LaudakiDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Laudaki")));

var app = builder.Build();

// Em desenvolvimento, as migrações pendentes são aplicadas ao subir. Produção ainda não definida.
if (app.Environment.IsDevelopment())
{
    using var escopo = app.Services.CreateScope();
    escopo.ServiceProvider.GetRequiredService<LaudakiDbContext>().Database.Migrate();
}

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.Run();
