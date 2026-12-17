namespace SlideWorks.WebApi.Features.Qa;

// The seam to question translation (C7). Both calls return once the work is queued, never when it is done, and a model
// failure becomes a Failed QuestionTranslation row, not an error to the caller.
public interface IQuestionTranslations
{
    // Translate one new question to every language someone in the room reads. Called after the ask has returned its 201.
    // askedAt is the stored question's AskedAt: the reader's hold (D4) ends at askedAt + QuestionHold.Window. Only enqueues.
    Task QueueAsync(string deckId, Guid roundId, int position, DateTimeOffset askedAt, CancellationToken cancellationToken);

    // Translate every non-withdrawn question of the deck's round into one language, open and waiting first, then answered
    // and hidden (D8, D30).
    Task BackfillAsync(string deckId, string language, CancellationToken cancellationToken);
}
