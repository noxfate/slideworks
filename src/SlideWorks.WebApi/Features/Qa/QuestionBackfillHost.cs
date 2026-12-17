using Agoda.IoC.Core;

namespace SlideWorks.WebApi.Features.Qa;

// Stops QuestionBackfill with the host: StopAsync cancels what the language-change events started and waits for it, bounded
// by the host's shutdown token, so nothing outlives the host (Q2). Starts nothing. A singleton.
[RegisterSingleton(For = typeof(IHostedService))]
public sealed class QuestionBackfillHost(QuestionBackfill backfill) : IHostedService
{
    public Task StartAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    public Task StopAsync(CancellationToken cancellationToken) => backfill.StopAsync(cancellationToken);
}
