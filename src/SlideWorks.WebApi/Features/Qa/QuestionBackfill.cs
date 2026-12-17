using Agoda.IoC.Core;

namespace SlideWorks.WebApi.Features.Qa;

// Runs IQuestionTranslations.BackfillAsync for the questions' language changes, and coalesces the calls (Q2). At most one
// backfill is in flight for a (deck, language); a request that arrives during the flight is remembered once and runs after
// it; a request inside the quiet window after a backfill ends is dropped, since that backfill already queued what was missing.
// Request returns at once: the work runs on the thread pool and every failure is logged with ids only. Dispose cancels what
// is running, so nothing outlives the host. A singleton.
[RegisterSingleton]
public sealed class QuestionBackfill(IQuestionTranslations translations, TimeProvider time, ILogger<QuestionBackfill> logger) : IDisposable
{
    // After a backfill ends, a further request for the same deck and language is dropped for this long.
    public static readonly TimeSpan QuietWindow = TimeSpan.FromSeconds(2);

    private readonly Lock _gate = new();
    private readonly Dictionary<(string Deck, string Language), Pair> _pairs = [];
    private readonly CancellationTokenSource _stopping = new();

    public void Request(string deckId, string language)
    {
        var key = (deckId, language);
        lock (_gate)
        {
            if (_stopping.IsCancellationRequested)
            {
                return;
            }
            if (!_pairs.TryGetValue(key, out var pair))
            {
                _pairs[key] = pair = new Pair();
            }
            if (pair.InFlight)
            {
                pair.Trailing = true;
                return;
            }
            if (time.GetUtcNow() < pair.QuietUntil)
            {
                return;
            }
            pair.InFlight = true;
        }
        _ = Task.Run(() => RunAsync(key), _stopping.Token);
    }

    public void Dispose()
    {
        _stopping.Cancel();
        _stopping.Dispose();
    }

    private async Task RunAsync((string Deck, string Language) key)
    {
        var again = true;
        while (again)
        {
            try
            {
                await translations.BackfillAsync(key.Deck, key.Language, _stopping.Token);
            }
            catch (OperationCanceledException) when (_stopping.IsCancellationRequested)
            {
                return;
            }
            catch (Exception e)
            {
                logger.LogWarning(e, "Backfilling questions failed for deck {DeckId} in {Language}", key.Deck, key.Language);
            }
            lock (_gate)
            {
                var pair = _pairs[key];
                pair.QuietUntil = time.GetUtcNow() + QuietWindow;
                again = pair.Trailing && !_stopping.IsCancellationRequested;
                pair.Trailing = false;
                pair.InFlight = again;
            }
            logger.LogInformation("Question backfill ended for deck {DeckId} in {Language}", key.Deck, key.Language);
        }
    }

    private sealed class Pair
    {
        public bool InFlight { get; set; }

        public bool Trailing { get; set; }

        public DateTimeOffset QuietUntil { get; set; }
    }
}
