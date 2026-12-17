namespace SlideWorks.WebApi.Features.Qa;

// Language changes that questions react to (C7). Both return at once and never throw, and neither takes an ICurrentActor,
// since the hub calls them.
public interface IQuestionLanguageEvents
{
    // A reader (a guest) chose a language to read in.
    Task ReaderLanguageAsync(string deckId, string language, CancellationToken cancellationToken);

    // The speaker's language changed: the screen captions language, translations turned off, or a new primary.
    Task SpeakerLanguageChangedAsync(string deckId, CancellationToken cancellationToken);
}
