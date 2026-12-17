using Agoda.IoC.Core;

namespace SlideWorks.WebApi.Features.Qa;

// Queues question translation (IQuestionTranslations). Singleton, as it holds no request state.
[RegisterSingleton(For = typeof(IQuestionTranslations))]
public class QuestionTranslations : IQuestionTranslations
{
    // TODO: translate and store each target language.
    public Task QueueAsync(string deckId, Guid roundId, int position, CancellationToken cancellationToken) => Task.CompletedTask;

    // TODO: translate and store each target language.
    public Task BackfillAsync(string deckId, string language, CancellationToken cancellationToken) => Task.CompletedTask;
}
