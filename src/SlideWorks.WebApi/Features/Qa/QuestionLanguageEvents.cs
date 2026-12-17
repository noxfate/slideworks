using Agoda.IoC.Core;

namespace SlideWorks.WebApi.Features.Qa;

// Reacts to reader and speaker language changes (IQuestionLanguageEvents). Singleton, as it holds no request state.
[RegisterSingleton(For = typeof(IQuestionLanguageEvents))]
public class QuestionLanguageEvents : IQuestionLanguageEvents
{
    // TODO: backfill on a language change (D8).
    public Task ReaderLanguageAsync(string deckId, string language, CancellationToken cancellationToken) => Task.CompletedTask;

    // TODO: backfill on a language change (D8).
    public Task SpeakerLanguageChangedAsync(string deckId, CancellationToken cancellationToken) => Task.CompletedTask;
}
