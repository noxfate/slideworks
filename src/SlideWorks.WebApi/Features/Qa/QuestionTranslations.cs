using System.Collections.Concurrent;
using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.Core.Qa;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Qa.Data;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Infrastructure.Database;
using SlideWorks.WebApi.Realtime;

namespace SlideWorks.WebApi.Features.Qa;

// Translates questions (IQuestionTranslations, C7, Q1). QueueAsync and BackfillAsync only enqueue; a per-deck drain, started
// with Task.Run when none runs, takes the items in order and ends itself when the queue is empty (the same drain shape as the
// caption pipeline's DeckCaptionQueue).
// - A new question is translated into every language someone reads, read when its item starts: the speaker's language and
//   every language a connected guest reads, less the question's own and those already stored. No target calls nothing.
//   The targets translate in parallel, each result stored in its own scope as it lands (Translated with text, else a Failed
//   row, final: never retried), then the list revision moves and the publisher runs, so guests re-read (D27). A duplicate key
//   (a backfill stored it first) is not an error.
// - The hold (D4): a one-shot timer on TimeProvider, due at the question's stored AskedAt plus QuestionHold.Window. If
//   the item has not ended by then, the revision moves once more and the publisher runs, so a reader whose translation isn't
//   stored gets the original marked as pending. An item that ends first stops its timer. A question still waiting behind an
//   earlier one when its hold ends has no targets known yet: if it then has some, the revision moves when it is taken.
// - A backfill (a reader's language changed) queues one item per question lacking that language, open and waiting questions
//   first, then answered and hidden (D8, D30), with no hold.
// - Memory is bounded (QuestionTranslationQueue.MAX_PENDING per deck).
// Nothing logs a question or its translation: ids, languages, outcomes and timings only (SW-943 D18). Only this class writes
// QuestionTranslation rows.
[RegisterSingleton(For = typeof(IQuestionTranslations))]
public sealed class QuestionTranslations(IServiceScopeFactory scopes, TimeProvider clock, ILogger<QuestionTranslations> log) : IQuestionTranslations, IDisposable
{
    private readonly ConcurrentDictionary<string, QuestionTranslationQueue> _queues = new(StringComparer.Ordinal);
    private readonly CancellationTokenSource _stop = new();

    public async Task QueueAsync(string deckId, Guid roundId, int position, CancellationToken cancellationToken)
    {
        var item = new QuestionTranslationItem(roundId, position, null);
        // The hold ends at the stored AskedAt plus the window, so delays on the request path don't stretch it (D4).
        var askedAt = await AskedAtAsync(roundId, position);
        if (askedAt is { } at)
        {
            var left = at + QuestionHold.Window - clock.GetUtcNow();
            item.Hold = clock.CreateTimer(_ => Task.Run(() => HoldEndedAsync(deckId, item), CancellationToken.None), null, left > TimeSpan.Zero ? left : TimeSpan.Zero, Timeout.InfiniteTimeSpan);
        }
        Enqueue(deckId, item);
    }

    private async Task<DateTimeOffset?> AskedAtAsync(Guid roundId, int position)
    {
        try
        {
            await using var scope = scopes.CreateAsyncScope();
            return (await scope.ServiceProvider.GetRequiredService<QaRows>().QuestionAsync(roundId, position + 1))?.AskedAt;
        }
        catch (Exception exception) when (!_stop.IsCancellationRequested)
        {
            log.LogError(exception, "The ask time of question {Position} of round {RoundId} could not be read; no hold", position + 1, roundId);
            return null;
        }
    }

    public async Task BackfillAsync(string deckId, string language, CancellationToken cancellationToken)
    {
        await using var scope = scopes.CreateAsyncScope();
        var reader = scope.ServiceProvider.GetRequiredService<QaReader>();
        if (await reader.LiveSessionAsync(deckId) is not { } session || await reader.OpenRoundAsync(session) is not { } roundId)
        {
            return;
        }
        var rows = scope.ServiceProvider.GetRequiredService<QaRows>();
        var stored = (await rows.TranslationsAsync(roundId)).Where(t => t.Language == language).Select(t => t.Position).ToHashSet();
        var lacking = (await rows.QuestionsAsync(roundId)).Where(q => q.Language != language && !stored.Contains(q.Position)).ToList();
        var ordered = lacking.Where(q => q.State != QuestionState.Answered && q.HiddenAt == null)
            .Concat(lacking.Where(q => q.State == QuestionState.Answered || q.HiddenAt != null));
        foreach (var question in ordered)
        {
            Enqueue(deckId, new QuestionTranslationItem(roundId, question.Position, language));
        }
    }

    public void Dispose()
    {
        _stop.Cancel();
        _stop.Dispose();
    }

    private void Enqueue(string deckId, QuestionTranslationItem item)
    {
        while (true)
        {
            var queue = _queues.GetOrAdd(deckId, _ => new QuestionTranslationQueue());
            if (queue.TryEnqueue(item, out var startDrain, out var dropped))
            {
                foreach (var gone in dropped)
                {
                    gone.Finish();
                    log.LogWarning("Question translation queue of deck {DeckId} is full: dropped the oldest item, question {Position}", deckId, gone.Position + 1);
                }
                if (startDrain)
                {
                    _ = Task.Run(() => DrainAsync(deckId, queue), _stop.Token);
                }
                return;
            }
            // The queue retired between the lookup and the enqueue: take the deck's next one.
            _queues.TryRemove(new KeyValuePair<string, QuestionTranslationQueue>(deckId, queue));
        }
    }

    private async Task DrainAsync(string deckId, QuestionTranslationQueue queue)
    {
        while (!_stop.IsCancellationRequested)
        {
            if (queue.Next() is not { } item)
            {
                if (queue.TryEndDrain())
                {
                    _queues.TryRemove(new KeyValuePair<string, QuestionTranslationQueue>(deckId, queue));
                    return;
                }
                continue;
            }
            try
            {
                await ProcessAsync(deckId, item);
            }
            catch (Exception exception) when (!_stop.IsCancellationRequested)
            {
                log.LogError(exception, "Question {Position} of round {RoundId} on deck {DeckId} was not translated", item.Position + 1, item.RoundId, deckId);
            }
            catch (OperationCanceledException)
            {
                return;
            }
            finally
            {
                item.Finish();
            }
        }
    }

    private async Task ProcessAsync(string deckId, QuestionTranslationItem item)
    {
        string text;
        string from;
        List<string> targets;
        await using (var scope = scopes.CreateAsyncScope())
        {
            var provider = scope.ServiceProvider;
            var rows = provider.GetRequiredService<QaRows>();
            if (await rows.QuestionAsync(item.RoundId, item.Position + 1) is not { } question)
            {
                return;
            }
            var option = await provider.GetRequiredService<AppDbContext>().PollOptions.AsNoTracking()
                .SingleOrDefaultAsync(o => o.RoundId == item.RoundId && o.Position == item.Position, _stop.Token);
            if (option == null)
            {
                return;
            }
            var stored = (await rows.TranslationsAsync(item.RoundId)).Where(t => t.Position == item.Position).Select(t => t.Language).ToHashSet(StringComparer.Ordinal);
            IReadOnlyList<string> wanted = item.Language != null
                ? [item.Language]
                : await ReadLanguagesAsync(provider, deckId);
            text = option.Text;
            from = question.Language;
            targets = [.. wanted.Where(l => l != from && !stored.Contains(l)).Distinct(StringComparer.Ordinal)];
        }
        var holdAlreadyEnded = item.Plan(targets);
        if (targets.Count == 0)
        {
            return;
        }
        if (holdAlreadyEnded)
        {
            // The hold ended while the item waited its turn: readers get the original as pending, so tell them once.
            await BumpAndPublishAsync(deckId, item.RoundId);
        }
        await Task.WhenAll(targets.Select(to => TranslateAndStoreAsync(deckId, item, text, from, to)));
    }

    // The speaker's language and every language a connected guest reads.
    private static async Task<IReadOnlyList<string>> ReadLanguagesAsync(IServiceProvider provider, string deckId)
    {
        var speaker = await provider.GetRequiredService<ISpeakerLanguage>().ForDeckAsync(deckId, CancellationToken.None);
        var reading = await provider.GetRequiredService<IAudienceRoster>().ReadingAsync(deckId);
        return [speaker, .. reading.Where(r => r.Count > 0).Select(r => r.Code)];
    }

    // One target: translates, stores the outcome, then moves the revision and publishes. Never throws but for shutdown, so
    // one language failing leaves the others alone.
    private async Task TranslateAndStoreAsync(string deckId, QuestionTranslationItem item, string text, string from, string to)
    {
        var (outcome, translated, modelId, ms) = await TranslateAsync(text, from, to);
        try
        {
            await using (var scope = scopes.CreateAsyncScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                db.QuestionTranslations.Add(new QuestionTranslation
                {
                    RoundId = item.RoundId,
                    Position = item.Position,
                    Language = to,
                    Text = translated,
                    ModelId = modelId,
                    Ms = ms,
                    Outcome = outcome,
                    CreatedAt = clock.GetUtcNow(),
                });
                try
                {
                    await db.SaveChangesAsync(_stop.Token);
                }
                catch (DbUpdateException exception) when (db.IsUniqueViolation(exception, "PK_QuestionTranslations"))
                {
                    log.LogInformation(exception, "Question {Position} of round {RoundId} to {To} was already stored", item.Position + 1, item.RoundId, to);
                    item.Stored(to);
                    return;
                }
            }
            item.Stored(to);
            log.LogInformation("Question {Position} of round {RoundId} to {To}: {Outcome} in {Ms} ms", item.Position + 1, item.RoundId, to, outcome, ms);
            await BumpAndPublishAsync(deckId, item.RoundId);
        }
        catch (Exception exception) when (!_stop.IsCancellationRequested)
        {
            log.LogError(exception, "Question {Position} of round {RoundId} to {To} could not be stored", item.Position + 1, item.RoundId, to);
        }
    }

    // The engine's answer as a row's outcome, text, model and the engine's own latency: Translated with non-blank text, else Failed.
    private async Task<(QuestionTranslationOutcome Outcome, string? Text, string? ModelId, int Ms)> TranslateAsync(string text, string from, string to)
    {
        try
        {
            await using var scope = scopes.CreateAsyncScope();
            var result = await scope.ServiceProvider.GetRequiredService<ITranslator>()
                .TranslateAsync(new TranslationRequest(text, from, to, TranslationContext.None, TranslationSource.Live), _stop.Token);
            return result.Outcome == TranslationOutcome.Translated && !string.IsNullOrWhiteSpace(result.Text)
                ? (QuestionTranslationOutcome.Translated, result.Text, result.ModelId, result.LatencyMs)
                : (QuestionTranslationOutcome.Failed, null, result.ModelId, result.LatencyMs);
        }
        catch (Exception exception) when (!_stop.IsCancellationRequested)
        {
            log.LogWarning(exception, "A question to {To} failed to translate", to);
            return (QuestionTranslationOutcome.Failed, null, null, 0);
        }
    }

    private async Task HoldEndedAsync(string deckId, QuestionTranslationItem item)
    {
        if (!item.HoldEnded())
        {
            return;
        }
        await BumpAndPublishAsync(deckId, item.RoundId);
    }

    // The round's list revision moves, then the questions are published (D27). A failure is logged: the row is stored.
    private async Task BumpAndPublishAsync(string deckId, Guid roundId)
    {
        try
        {
            await using var scope = scopes.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<QaRevisions>().BumpAsync(roundId.ToString());
            await scope.ServiceProvider.GetRequiredService<IQuestionPublisher>().PublishAsync(deckId);
        }
        catch (Exception exception) when (!_stop.IsCancellationRequested)
        {
            log.LogError(exception, "Publishing the questions of deck {DeckId} after a translation failed", deckId);
        }
    }
}
