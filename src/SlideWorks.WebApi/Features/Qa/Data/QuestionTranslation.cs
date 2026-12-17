namespace SlideWorks.WebApi.Features.Qa.Data;

// One question's translation into one language, keyed by the question's (RoundId, Position) and the target Language (a
// catalogue code). Text is set exactly when Outcome is Translated (a check constraint). ModelId and Ms (milliseconds) say
// which model made it and how long it took. Never deleted. Only Features/Qa writes it.
public class QuestionTranslation
{
    public Guid RoundId { get; set; }

    public int Position { get; set; }

    public required string Language { get; set; }

    public string? Text { get; set; }

    public string? ModelId { get; set; }

    public int? Ms { get; set; }

    public QuestionTranslationOutcome Outcome { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
}
