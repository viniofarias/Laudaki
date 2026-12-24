using Microsoft.Extensions.Logging;

namespace Laudaki.Api.Tests;

public sealed class LogsCapturados : ILoggerProvider, ILogger
{
    private readonly List<string> _mensagens = [];

    public List<string> Mensagens
    {
        get { lock (_mensagens) return [.. _mensagens]; }
    }

    public ILogger CreateLogger(string categoria) => this;

    public void Log<TState>(LogLevel nivel, EventId id, TState estado, Exception? erro,
        Func<TState, Exception?, string> formatar)
    {
        lock (_mensagens) _mensagens.Add($"{formatar(estado, erro)}\n{erro}");
    }

    public bool IsEnabled(LogLevel nivel) => true;

    public IDisposable? BeginScope<TState>(TState estado) where TState : notnull => null;

    public void Dispose() { }
}
