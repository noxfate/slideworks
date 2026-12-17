namespace SlideWorks.WebApi.Features.Qa;

// One question waiting in a deck's translation queue. Language null means every language someone reads (a new question);
// a code means that one language only (a backfill). Hold is the one-shot timer that ends the reader's hold (D4) on a new
// question, and Done is set when the item has ended, so a hold that fires after it does nothing.
internal sealed class QuestionTranslationItem(Guid roundId, int position, string? language)
{
    private volatile bool _done;

    public Guid RoundId { get; } = roundId;

    public int Position { get; } = position;

    public string? Language { get; } = language;

    public ITimer? Hold { get; set; }

    public bool Done => _done;

    // The item has ended, so its hold timer is not needed.
    public void Finish()
    {
        _done = true;
        Hold?.Dispose();
    }
}
