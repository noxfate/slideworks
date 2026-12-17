namespace SlideWorks.WebApi.Features.Qa;

// One deck's question translation queue: the items waiting to be taken in, one drain at a time. Memory is bounded: past
// MAX_PENDING the oldest waiting items go first. A queue whose drain ended on empty is retired, so a later item takes a new
// queue and an idle deck holds nothing.
internal sealed class QuestionTranslationQueue
{
    public const int MAX_PENDING = 200;

    private readonly Lock _gate = new();
    private readonly List<QuestionTranslationItem> _pending = [];
    private bool _draining;
    private bool _retired;

    // False when the queue was retired and the caller must take a new one. startDrain is true when the caller must start the
    // drain. dropped are the oldest items that went to stay within MAX_PENDING; the caller finishes them.
    public bool TryEnqueue(QuestionTranslationItem item, out bool startDrain, out IReadOnlyList<QuestionTranslationItem> dropped)
    {
        lock (_gate)
        {
            startDrain = false;
            dropped = [];
            if (_retired)
            {
                return false;
            }
            _pending.Add(item);
            if (_pending.Count > MAX_PENDING)
            {
                var over = _pending.Count - MAX_PENDING;
                dropped = [.. _pending.Take(over)];
                _pending.RemoveRange(0, over);
            }
            startDrain = !_draining;
            _draining = true;
            return true;
        }
    }

    // The next item, or null when none is waiting. A null does not end the drain: the caller then calls TryEndDrain.
    public QuestionTranslationItem? Next()
    {
        lock (_gate)
        {
            if (_pending.Count == 0)
            {
                return null;
            }
            var item = _pending[0];
            _pending.RemoveAt(0);
            return item;
        }
    }

    // Ends the drain and retires the queue when nothing came in since Next returned null (false when something did: the caller
    // drains on).
    public bool TryEndDrain()
    {
        lock (_gate)
        {
            if (_pending.Count > 0)
            {
                return false;
            }
            _draining = false;
            _retired = true;
            return true;
        }
    }
}
