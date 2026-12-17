namespace SlideWorks.WebApi.Features.Qa;

// One question waiting in a deck's translation queue. Language null means every language someone reads (a new question);
// a code means that one language only (a backfill). Hold is the one-shot timer that ends the reader's hold (D4) on a new
// question. The targets and the hold are settled under one lock: Plan sets the targets when the item is taken, Stored
// removes one when its row is stored, and HoldEnded says whether a target still lacks a row, so "all rows stored" and "hold
// fired" can't both publish.
internal sealed class QuestionTranslationItem(Guid roundId, int position, string? language)
{
    private readonly Lock _gate = new();
    private HashSet<string>? _pending;
    private bool _holdFired;

    public Guid RoundId { get; } = roundId;

    public int Position { get; } = position;

    public string? Language { get; } = language;

    public ITimer? Hold { get; set; }

    // Sets the languages whose rows are still to come. True when the hold already ended while the item waited and some
    // target remains (the caller tells readers once).
    public bool Plan(IEnumerable<string> targets)
    {
        lock (_gate)
        {
            _pending = [.. targets];
            return _holdFired && _pending.Count > 0;
        }
    }

    // A row for the language is stored (or was).
    public void Stored(string language)
    {
        lock (_gate)
        {
            _pending?.Remove(language);
        }
    }

    // The hold fired: true when it must publish now, i.e. the targets are known and one has no row. When the item hasn't been
    // taken yet, Plan reports it instead.
    public bool HoldEnded()
    {
        lock (_gate)
        {
            _holdFired = true;
            return _pending is { Count: > 0 };
        }
    }

    // The item has ended, so its hold timer is not needed.
    public void Finish() => Hold?.Dispose();
}
