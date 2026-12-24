using Laudaki.Api.Acesso.Entities;
using Laudaki.Api.Acesso.Repositories;
using Laudaki.Api.Acesso.Services;
using Laudaki.Api.Dados;
using Laudaki.Api.Laudos.Repositories;
using Laudaki.Api.Laudos.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddDbContext<LaudakiDbContext>(o =>
    o.UseNpgsql(builder.Configuration.GetConnectionString("Laudaki")));
builder.Services.AddScoped<ITiposExameRepository, TiposExameRepository>();
builder.Services.AddScoped<ICargaTemplates, CargaTemplates>();
builder.Services.AddScoped<IExamesService, ExamesService>();
builder.Services.AddScoped<ILaudosRepository, LaudosRepository>();
builder.Services.AddScoped<ILaudosService, LaudosService>();
builder.Services.AddSingleton<IPdfLaudo, PdfLaudo>();
builder.Services.AddScoped<IUsuariosRepository, UsuariosRepository>();
builder.Services.AddScoped<ILoginService, LoginService>();
builder.Services.AddScoped<ICargaUsuarioDesenvolvimento, CargaUsuarioDesenvolvimento>();
builder.Services.AddSingleton<IPasswordHasher<Usuario>, PasswordHasher<Usuario>>();
builder.Services.AddSingleton<ChaveJwt>();
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<ChaveJwt>((o, chaveJwt) =>
    {
        o.MapInboundClaims = false;
        o.TokenValidationParameters = new TokenValidationParameters
        {
            IssuerSigningKey = chaveJwt.Chave,
            ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
            // Emissor e consumidor são a própria API: a assinatura já identifica a origem.
            ValidateIssuer = false,
            ValidateAudience = false,
            ClockSkew = TimeSpan.Zero,
        };
    });
builder.Services.AddAuthorization();
builder.Services.AddControllers();
builder.Services.AddProblemDetails();

var app = builder.Build();

try
{
    // Falha ao subir, e não no primeiro login. Fica depois do Build() para não exigir a chave no `dotnet ef`.
    app.Services.GetRequiredService<ChaveJwt>();
}
catch (InvalidOperationException e)
{
    app.Logger.LogCritical("Falha na configuração da autenticação: {Mensagem}", e.Message);
    return 1;
}

// Em desenvolvimento, as migrações pendentes, a carga dos templates e o usuário são aplicados ao subir.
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

    try
    {
        await escopo.ServiceProvider.GetRequiredService<ICargaUsuarioDesenvolvimento>().CarregarAsync();
    }
    catch (InvalidOperationException e)
    {
        app.Logger.LogCritical("Falha na carga do usuário de desenvolvimento: {Mensagem}", e.Message);
        return 1;
    }
}
else
{
    // Fora de Development: erro não tratado vira 500 em ProblemDetails, sem detalhes internos, e é registrado no log.
    // Em Development vale a página de exceção do ASP.NET, com o stack trace.
    app.UseExceptionHandler();
}

app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapControllers();

app.Run();
return 0;

// Exposto para o WebApplicationFactory dos testes de integração.
public partial class Program;
