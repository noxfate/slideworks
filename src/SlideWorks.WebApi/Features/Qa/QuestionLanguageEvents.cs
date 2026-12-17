using Agoda.IoC.Core;
using SlideWorks.Core.Translations;

namespace SlideWorks.WebApi.Features.Qa;

// Reacts to reader and speaker language changes (IQuestionLanguageEvents, D8, D30). Both calls hand the work to
// QuestionBackfill (which tracks it, so the host's stop cancels and awaits it) and return at once; a failure is logged, never thrown. A speaker change also publishes a
// fresh questionControl before any translation lands, so the panel and the big screen switch language at once. ISpeakerLanguage
// and IQuestionPublisher are resolved in a scope of this class's own, since the hub that calls it has no request. A singleton.
[RegisterSingleton(For = typeof(IQuestionLanguageEvents))]
public sealed class QuestionLanguageEvents(
    IServiceScopeFactory scopes,
    QuestionBackfill backfill,
    ILogger<QuestionLanguageEvents> logger) : IQuestionLanguageEvents
{
    public Task ReaderLanguageAsync(string deckId, string language, CancellationToken cancellationToken)
    {
        if (LanguageCatalogue.Find(language) is not null)
        {
            backfill.Request(deckId, language);
        }
        return Task.CompletedTask;
    }

    public Task SpeakerLanguageChangedAsync(string deckId, CancellationToken cancellationToken)
    {
        backfill.Track(cancel => SpeakerChangedAsync(deckId, cancel));
        return Task.CompletedTask;
    }

    private async Task SpeakerChangedAsync(string deckId, CancellationToken cancellationToken)
    {
        try
        {
            await using var scope = scopes.CreateAsyncScope();
            var language = await scope.ServiceProvider.GetRequiredService<ISpeakerLanguage>().ForDeckAsync(deckId, cancellationToken);
            await PublishAsync(scope.ServiceProvider.GetRequiredService<IQuestionPublisher>(), deckId);
            backfill.Request(deckId, language);
        }
        catch (Exception e) when (e is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(e, "Reacting to the speaker's language change failed for deck {DeckId}", deckId);
        }
    }

    private async Task PublishAsync(IQuestionPublisher publisher, string deckId)
    {
        try
        {
            await publisher.PublishAsync(deckId);
        }
        catch (Exception e)
        {
            logger.LogWarning(e, "Publishing questionControl after a language change failed for deck {DeckId}", deckId);
        }
    }
}
