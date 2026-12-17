namespace SlideWorks.WebApi.Features.Qa;

// The speaker's language for Q&A (D2, D20): the big screen's captions language, else the deck's primary language. Per
// request, because it reads the database.
public interface ISpeakerLanguage
{
    Task<string> ForDeckAsync(string deckId, CancellationToken cancellationToken);
}
