using Agoda.IoC.Core;

namespace SlideWorks.WebApi.Features.Qa;

// Runs IQuestionTranslations.BackfillAsync for the questions' language changes, and coalesces the calls (Q2). At most one
// backfill is in flight for a (deck, language); a request that arrives during the flight is remembered once and runs after
// it; a request inside the quiet window after a backfill ends is dropped, since that backfill already queued what was missing.
// The quiet window is measured on TimeProvider's monotonic timestamp, so a step of the wall clock changes nothing. Once the
// window has passed, the pair's entry is removed (a timer on TimeProvider, guarded by a generation so a backfill that began in
// the meantime keeps its entry), so memory follows the decks in use, not every deck ever seen.
// Request returns at once: the work runs on the thread pool and every failure is logged with ids only. Every running task,
// this class's and the ones Track starts, is remembered; StopAsync (called by QuestionBackfillHost when the host stops)
// refuses new work, cancels the running work and waits for it, bounded by the host's shutdown token. A singleton.
[RegisterSingleton]
public sealed class QuestionBackfill(IQuestionTranslations translations, TimeProvider time, ILogger<QuestionBackfill> logger) : IDisposable
{
    // After a backfill ends, a further request for the same deck and language is dropped for this long.
    public static readonly TimeSpan QuietWindow = TimeSpan.FromSeconds(2);

    private readonly Lock _gate = new();
    private readonly Dictionary<(string Deck, string Language), Pair> _pairs = [];
    private readonly HashSet<Task> _running = [];
    private readonly CancellationTokenSource _stopping = new();
    private bool _stopped;

    // How many (deck, language) pairs are remembered; an idle pair is gone once its quiet window has passed.
    public int TrackedPairs
    {
        get
        {
            lock (_gate)
            {
                return _pairs.Count;
            }
        }
    }

    public void Request(string deckId, string language)
    {
        var key = (deckId, language);
        lock (_gate)
        {
            if (_stopped)
            {
                return;
            }
            if (!_pairs.TryGetValue(key, out var pair))
            {
                _pairs[key] = pair = new Pair();
            }
            if (pair.InFlight)
            {
                // The trailing run already covers this language; only the first flight remembers one more run.
                pair.Trailing |= !pair.InTrailingRun;
                return;
            }
            if (pair.EndedAt is { } endedAt && time.GetElapsedTime(endedAt) < QuietWindow)
            {
                return;
            }
            pair.InFlight = true;
            pair.Expiry?.Dispose();
            pair.Expiry = null;
            StartLocked(() => RunAsync(key, pair));
        }
    }

    // Runs work on the thread pool and returns at once, with the same promise as Request: StopAsync cancels it and waits for it.
    // Work that throws is the caller's to catch. Nothing starts once the host has stopped.
    public void Track(Func<CancellationToken, Task> work)
    {
        lock (_gate)
        {
            if (_stopped)
            {
                return;
            }
            StartLocked(() => work(_stopping.Token));
        }
    }

    public async Task StopAsync(CancellationToken cancellationToken)
    {
        Task[] running;
        lock (_gate)
        {
            _stopped = true;
            foreach (var pair in _pairs.Values)
            {
                pair.Expiry?.Dispose();
            }
            _pairs.Clear();
            running = [.. _running];
        }
        try
        {
            await _stopping.CancelAsync();
        }
        catch (ObjectDisposedException)
        {
            // WebApplicationFactory disposes the container, and so Dispose, before the host's StopAsync; Dispose has already cancelled.
        }
        var finished = Task.WhenAll(running);
        if (await Task.WhenAny(finished, Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken)) != finished)
        {
            logger.LogWarning("Question backfills were still running when the host's stop time ran out");
        }
    }

    public void Dispose()
    {
        lock (_gate)
        {
            _stopped = true;
            foreach (var pair in _pairs.Values)
            {
                pair.Expiry?.Dispose();
            }
        }
        try
        {
            _stopping.Cancel();
        }
        catch (ObjectDisposedException)
        {
            // Disposed before: Dispose is safe to repeat.
        }
        _stopping.Dispose();
    }

    // Called with _gate held, so the task is in _running before it can take the lock to remove itself.
    private void StartLocked(Func<Task> work)
    {
        Task? task = null;
        task = Task.Run(
            async () =>
            {
                try
                {
                    await work();
                }
                finally
                {
                    lock (_gate)
                    {
                        _running.Remove(task!);
                    }
                }
            },
            CancellationToken.None);
        _running.Add(task);
    }

    private async Task RunAsync((string Deck, string Language) key, Pair pair)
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
                if (_stopped)
                {
                    return;
                }
                pair.EndedAt = time.GetTimestamp();
                pair.Generation++;
                again = pair.Trailing;
                pair.Trailing = false;
                pair.InFlight = again;
                pair.InTrailingRun = again;
                if (!again)
                {
                    ScheduleExpiryLocked(key, pair);
                }
            }
            logger.LogInformation("Question backfill ended for deck {DeckId} in {Language}", key.Deck, key.Language);
        }
    }

    private void ScheduleExpiryLocked((string Deck, string Language) key, Pair pair)
    {
        var generation = pair.Generation;
        pair.Expiry?.Dispose();
        pair.Expiry = time.CreateTimer(_ => Expire(key, pair, generation), null, QuietWindow, Timeout.InfiniteTimeSpan);
    }

    // Removes the pair only if it is still the one that was scheduled, idle, with the same generation and out of its window:
    // a request that started a newer backfill, or a stale timer, leaves it alone.
    private void Expire((string Deck, string Language) key, Pair pair, int generation)
    {
        lock (_gate)
        {
            if (pair.InFlight || pair.Generation != generation || pair.EndedAt is not { } endedAt || time.GetElapsedTime(endedAt) < QuietWindow)
            {
                return;
            }
            if (_pairs.TryGetValue(key, out var current) && ReferenceEquals(current, pair))
            {
                _pairs.Remove(key);
                pair.Expiry?.Dispose();
                pair.Expiry = null;
            }
        }
    }

    private sealed class Pair
    {
        public bool InFlight { get; set; }

        public bool Trailing { get; set; }

        public bool InTrailingRun { get; set; }

        public long? EndedAt { get; set; }

        public int Generation { get; set; }

        public ITimer? Expiry { get; set; }
    }
}
