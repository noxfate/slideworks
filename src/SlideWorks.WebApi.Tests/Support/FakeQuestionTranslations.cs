using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Features.Qa;

namespace SlideWorks.WebApi.Tests.Support;

// IQuestionTranslations for tests of what asks for translations: it translates nothing and records each call, in order.
// Queued holds "{deck}/{round}/{position}", Backfilled "{deck}/{language}". Add it with FakeQuestionTranslations.AddTo. The
// app, and so this fake, is shared by every test in a fixture: each test uses deck ids of its own.
public sealed class FakeQuestionTranslations : IQuestionTranslations
{
    public CollectedItems<string> Queued { get; } = new();

    public CollectedItems<string> Backfilled { get; } = new();

    // The askedAt each Queued call was given, in the same order.
    public CollectedItems<DateTimeOffset> AskedAts { get; } = new();

    public static void AddTo(IServiceCollection services)
        => services.AddSingleton<FakeQuestionTranslations>().AddSingleton<IQuestionTranslations>(provider => provider.GetRequiredService<FakeQuestionTranslations>());

    public Task QueueAsync(string deckId, Guid roundId, int position, DateTimeOffset askedAt, CancellationToken cancellationToken)
    {
        Queued.Add($"{deckId}/{roundId}/{position}");
        AskedAts.Add(askedAt);
        return Task.CompletedTask;
    }

    public Task BackfillAsync(string deckId, string language, CancellationToken cancellationToken)
    {
        Backfilled.Add($"{deckId}/{language}");
        return Task.CompletedTask;
    }
}
