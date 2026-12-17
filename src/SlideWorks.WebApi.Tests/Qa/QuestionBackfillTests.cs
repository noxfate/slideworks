using System.Collections.Concurrent;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Time.Testing;
using SlideWorks.WebApi.Features.Qa;
using SlideWorks.WebApi.Tests.Support;
using SlideWorks.WebApi.Tests.Support.Timing;

namespace SlideWorks.WebApi.Tests.Qa;

// QuestionBackfill on its own, with a double for the translations seam, a FakeTimeProvider and gates, so no test sleeps
// (Q2): the quiet window runs on the monotonic timestamp, an idle pair is removed once its window has passed without
// removing a newer one, and stopping the host cancels and awaits what runs and starts nothing more.
[TestFixture]
[CancelAfter(30000)]
public class QuestionBackfillTests
{
    private FakeTimeProvider _clock = null!;
    private HeldTimerClock _held = null!;
    private GatedBackfills _translations = null!;
    private CapturingLoggerProvider _logs = null!;
    private QuestionBackfill _backfill = null!;

    [SetUp]
    public void CreateBackfill()
    {
        _clock = new FakeTimeProvider();
        _held = new HeldTimerClock(_clock);
        _translations = new GatedBackfills();
        var services = new ServiceCollection();
        _logs = CapturingLoggerProvider.Replace<QuestionBackfill>(services);
        _backfill = new QuestionBackfill(_translations, _held, LoggerOf<QuestionBackfill>(services));
    }

    [TearDown]
    public void DisposeBackfill()
    {
        _translations.ReleaseAll();
        _backfill.Dispose();
        _logs.Dispose();
    }

    [Test]
    public async Task Request_WhenWallClockStepsBackAfterTheWindow_ShouldBackfillAgain()
    {
        _backfill.Request("d1", "th");
        await EndedAsync("d1", "th");
        _clock.Advance(QuestionBackfill.QuietWindow + TimeSpan.FromMilliseconds(1));
        _held.StepWall(TimeSpan.FromHours(-1));

        _backfill.Request("d1", "th");

        await Bounded.AwaitAsync(_translations.Started.WhenAsync(calls => calls.Count(c => c == "d1/th") >= 2), "the second backfill");
        _translations.Started.Items.Count(c => c == "d1/th").ShouldBe(2);
    }

    [Test]
    public async Task Request_WhenWallClockStepsForwardInsideTheWindow_ShouldNotBackfillAgain()
    {
        _backfill.Request("d1", "th");
        await EndedAsync("d1", "th");
        _held.StepWall(TimeSpan.FromHours(1));

        _backfill.Request("d1", "th");
        _backfill.Request("d1", "ja");

        await Bounded.AwaitAsync(_translations.Started.WhenAsync(calls => calls.Contains("d1/ja")), "the marker backfill");
        _translations.Started.Items.Count(c => c == "d1/th").ShouldBe(1);
    }

    [Test]
    public async Task Request_WhenItArrivesDuringTheTrailingRun_ShouldNotScheduleAThirdRun()
    {
        var runs = _translations.HoldRuns("d1/th", 2);
        _backfill.Request("d1", "th");
        await Bounded.AwaitAsync(_translations.Started.WhenAsync(calls => calls.Contains("d1/th")), "the first run");
        _backfill.Request("d1", "th");
        runs[0].SetResult();
        await Bounded.AwaitAsync(_translations.Started.WhenAsync(calls => calls.Count(c => c == "d1/th") >= 2), "the trailing run");

        _backfill.Request("d1", "th");
        runs[1].SetResult();
        await EndedAsync("d1", "th");
        _backfill.Request("d1", "th");
        _backfill.Request("d1", "ja");

        await Bounded.AwaitAsync(_translations.Started.WhenAsync(calls => calls.Contains("d1/ja")), "the marker backfill");
        _translations.Started.Items.Count(c => c == "d1/th").ShouldBe(2);
    }

    [Test]
    public async Task Request_WhenTheWindowHasPassed_ShouldRemoveTheIdlePair()
    {
        _backfill.Request("d1", "th");
        await EndedAsync("d1", "th");
        _backfill.TrackedPairs.ShouldBe(1);

        _clock.Advance(QuestionBackfill.QuietWindow + TimeSpan.FromMilliseconds(1));
        _held.FireAll();

        _backfill.TrackedPairs.ShouldBe(0);
    }

    [Test]
    public async Task Request_WhenARequestRacesTheRemoval_ShouldRunAndKeepItsPair()
    {
        _backfill.Request("d1", "th");
        await EndedAsync("d1", "th");
        var staleTimer = _held.Timers.Single();
        _clock.Advance(QuestionBackfill.QuietWindow + TimeSpan.FromMilliseconds(1));
        _translations.Hold("d1/th");

        _backfill.Request("d1", "th");
        await Bounded.AwaitAsync(_translations.Started.WhenAsync(calls => calls.Count(c => c == "d1/th") >= 2), "the second backfill");
        staleTimer.Fire();

        _backfill.TrackedPairs.ShouldBe(1);
        _translations.Release("d1/th");
        await Bounded.AwaitAsync(_logs.WhenLogged(line => line.Contains("ended for deck d1 in th") && _held.Timers.Count == 2), "the second end");
        staleTimer.Fire();
        _backfill.TrackedPairs.ShouldBe(1);
        _clock.Advance(QuestionBackfill.QuietWindow + TimeSpan.FromMilliseconds(1));
        _held.Timers[1].Fire();
        _backfill.TrackedPairs.ShouldBe(0);
        _backfill.Request("d1", "th");
        await Bounded.AwaitAsync(_translations.Started.WhenAsync(calls => calls.Count(c => c == "d1/th") >= 3), "the third backfill");
    }

    [Test]
    public async Task StopAsync_WhenABackfillRuns_ShouldCancelItAndWaitForIt()
    {
        _translations.Hold("d1/th");
        _backfill.Request("d1", "th");
        await Bounded.AwaitAsync(_translations.Started.WhenAsync(calls => calls.Contains("d1/th")), "the backfill");

        var stopping = _backfill.StopAsync(CancellationToken.None);

        await Bounded.AwaitAsync(_translations.Cancelled.WhenAsync(calls => calls.Contains("d1/th")), "the cancellation");
        stopping.IsCompleted.ShouldBeFalse();
        _translations.ReleaseAll();
        await Bounded.AwaitAsync(stopping, "the stop");
    }

    [Test]
    public async Task StopAsync_WhenTheHostsStopTimeRunsOut_ShouldReturnAndLogIt()
    {
        _translations.Hold("d1/th");
        _backfill.Request("d1", "th");
        await Bounded.AwaitAsync(_translations.Started.WhenAsync(calls => calls.Contains("d1/th")), "the backfill");
        using var stopTime = new CancellationTokenSource();

        var stopping = _backfill.StopAsync(stopTime.Token);
        await Bounded.AwaitAsync(_translations.Cancelled.WhenAsync(calls => calls.Contains("d1/th")), "the cancellation");
        await stopTime.CancelAsync();

        await Bounded.AwaitAsync(stopping, "the stop");
        _logs.Lines.Any(line => line.Contains("still running when the host's stop time ran out")).ShouldBeTrue();
    }

    [Test]
    public async Task StopAsync_WhenTrackedWorkRuns_ShouldCancelItAndWaitForIt()
    {
        var entered = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var unwind = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var sawCancel = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        _backfill.Track(async token =>
        {
            entered.SetResult();
            try
            {
                await UntilCancelledAsync(new TaskCompletionSource().Task, token);
            }
            catch (OperationCanceledException)
            {
                sawCancel.SetResult();
                await unwind.Task;
            }
        });
        await Bounded.AwaitAsync(entered.Task, "the tracked work");

        var stopping = _backfill.StopAsync(CancellationToken.None);

        await Bounded.AwaitAsync(sawCancel.Task, "the cancellation");
        stopping.IsCompleted.ShouldBeFalse();
        unwind.SetResult();
        await Bounded.AwaitAsync(stopping, "the stop");
    }

    [Test]
    public async Task StopAsync_WhenTheContainerDisposedItFirst_ShouldReturn()
    {
        _backfill.Dispose();

        await Should.NotThrowAsync(() => _backfill.StopAsync(CancellationToken.None));
    }

    [Test]
    public async Task Request_WhenTheHostHasStopped_ShouldStartNothing()
    {
        await _backfill.StopAsync(CancellationToken.None);
        var tracked = false;

        _backfill.Request("d1", "th");
        _backfill.Track(_ =>
        {
            tracked = true;
            return Task.CompletedTask;
        });

        _translations.Started.Items.ShouldBeEmpty();
        tracked.ShouldBeFalse();
        _backfill.TrackedPairs.ShouldBe(0);
    }

    [Test]
    public async Task SpeakerLanguageChangedAsync_WhenTheHostStops_ShouldCancelAndAwaitTheReaction()
    {
        var speaker = new BlockedSpeakerLanguage();
        var services = new ServiceCollection();
        var eventLogs = CapturingLoggerProvider.Replace<QuestionLanguageEvents>(services);
        var scopes = new FixedScopes(new Dictionary<Type, object> { [typeof(ISpeakerLanguage)] = speaker, [typeof(IQuestionPublisher)] = new FakeQuestionPublisher() });
        var events = new QuestionLanguageEvents(scopes, _backfill, LoggerOf<QuestionLanguageEvents>(services));
        await events.SpeakerLanguageChangedAsync("d1", CancellationToken.None);
        await Bounded.AwaitAsync(speaker.Entered.Task, "the speaker's language read");

        var stopping = _backfill.StopAsync(CancellationToken.None);

        await Bounded.AwaitAsync(speaker.SawCancel.Task, "the cancellation");
        stopping.IsCompleted.ShouldBeFalse();
        speaker.Unwind.SetResult();
        await Bounded.AwaitAsync(stopping, "the stop");
        eventLogs.Lines.ShouldBeEmpty();
        _translations.Started.Items.ShouldBeEmpty();
    }

    private static ILogger<T> LoggerOf<T>(ServiceCollection services) => (ILogger<T>)services.Single(d => d.ServiceType == typeof(ILogger<T>)).ImplementationInstance!;

    // Waits for the task, or throws OperationCanceledException when the token is cancelled first.
    private static async Task UntilCancelledAsync(Task task, CancellationToken cancellationToken)
    {
        if (await Task.WhenAny(task, Task.Delay(Timeout.InfiniteTimeSpan, cancellationToken)) != task)
        {
            cancellationToken.ThrowIfCancellationRequested();
        }
    }

    private Task EndedAsync(string deck, string language) => Bounded.AwaitAsync(_logs.WhenLogged(line => line.Contains($"ended for deck {deck} in {language}")), "the backfill's end");

    // Holds a backfill a test armed until released; honours the token, and then waits for a release before it unwinds, so a
    // test can see that the stop waits for it.
    private sealed class GatedBackfills : IQuestionTranslations
    {
        private readonly ConcurrentDictionary<string, TaskCompletionSource> _held = new();
        private readonly TaskCompletionSource _unwind = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public CollectedItems<string> Started { get; } = new();

        public CollectedItems<string> Cancelled { get; } = new();

        private readonly ConcurrentDictionary<string, ConcurrentQueue<TaskCompletionSource>> _runs = new();
        private readonly List<TaskCompletionSource> _runGates = [];

        // Holds the next `count` runs of the call, one gate each, in order; a test releases a gate to let that run end.
        public IReadOnlyList<TaskCompletionSource> HoldRuns(string call, int count)
        {
            var gates = Enumerable.Range(0, count).Select(_ => new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously)).ToArray();
            _runs[call] = new ConcurrentQueue<TaskCompletionSource>(gates);
            lock (_runGates)
            {
                _runGates.AddRange(gates);
            }
            return gates;
        }

        public void Hold(string call) => _held[call] = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        public void Release(string call)
        {
            if (_held.TryGetValue(call, out var gate))
            {
                gate.TrySetResult();
            }
        }

        public void ReleaseAll()
        {
            foreach (var gate in _held.Values)
            {
                gate.TrySetResult();
            }
            lock (_runGates)
            {
                foreach (var gate in _runGates)
                {
                    gate.TrySetResult();
                }
            }
            _unwind.TrySetResult();
        }

        public Task QueueAsync(string deckId, Guid roundId, int position, DateTimeOffset askedAt, CancellationToken cancellationToken) => Task.CompletedTask;

        public async Task BackfillAsync(string deckId, string language, CancellationToken cancellationToken)
        {
            var call = $"{deckId}/{language}";
            Started.Add(call);
            if (_runs.TryGetValue(call, out var queue) && queue.TryDequeue(out var run))
            {
                await UntilCancelledAsync(run.Task, cancellationToken);
            }
            if (_held.TryGetValue(call, out var gate))
            {
                try
                {
                    await UntilCancelledAsync(gate.Task, cancellationToken);
                }
                catch (OperationCanceledException)
                {
                    Cancelled.Add(call);
                    await _unwind.Task;
                    throw;
                }
            }
        }
    }

    // A scope factory whose scopes resolve the given instances, so the events class runs without a container.
    private sealed class FixedScopes(Dictionary<Type, object> services) : IServiceScopeFactory, IServiceScope, IServiceProvider
    {
        public IServiceProvider ServiceProvider => this;

        public IServiceScope CreateScope() => this;

        public object? GetService(Type serviceType) => services.GetValueOrDefault(serviceType);

        public void Dispose()
        {
        }
    }

    private sealed class BlockedSpeakerLanguage : ISpeakerLanguage
    {
        public TaskCompletionSource Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public TaskCompletionSource SawCancel { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public TaskCompletionSource Unwind { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public async Task<string> ForDeckAsync(string deckId, CancellationToken cancellationToken)
        {
            Entered.SetResult();
            try
            {
                await UntilCancelledAsync(new TaskCompletionSource().Task, cancellationToken);
            }
            catch (OperationCanceledException)
            {
                SawCancel.SetResult();
                await Unwind.Task;
                throw;
            }
            return "en";
        }
    }

    // A clock over a FakeTimeProvider whose timers fire only when a test says so, so a stale timer can be fired after a newer
    // backfill began, which a real timer cannot be made to do on purpose.
    private sealed class HeldTimerClock(FakeTimeProvider inner) : TimeProvider
    {
        private readonly Lock _gate = new();
        private readonly List<HeldTimer> _timers = [];
        private TimeSpan _wallOffset;

        public override TimeZoneInfo LocalTimeZone => inner.LocalTimeZone;

        public override long TimestampFrequency => inner.TimestampFrequency;

        public IReadOnlyList<HeldTimer> Timers
        {
            get
            {
                lock (_gate)
                {
                    return [.. _timers];
                }
            }
        }

        public void FireAll() => Timers.ToList().ForEach(timer => timer.Fire());

        // Moves the wall clock by step (back when negative) without moving the timestamp.
        public void StepWall(TimeSpan step) => _wallOffset += step;

        public override DateTimeOffset GetUtcNow() => inner.GetUtcNow() + _wallOffset;

        public override long GetTimestamp() => inner.GetTimestamp();

        public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
        {
            var timer = new HeldTimer(() => callback(state));
            lock (_gate)
            {
                _timers.Add(timer);
            }
            return timer;
        }
    }

    private sealed class HeldTimer(Action callback) : ITimer
    {
        public void Fire() => callback();

        public bool Change(TimeSpan dueTime, TimeSpan period) => true;

        public void Dispose()
        {
        }

        public ValueTask DisposeAsync() => ValueTask.CompletedTask;
    }
}
