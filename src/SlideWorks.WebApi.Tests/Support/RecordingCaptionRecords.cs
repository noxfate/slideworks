using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Realtime.Captions;

namespace SlideWorks.WebApi.Tests.Support;

// ICaptionRecords that keeps every line and delivery it is given, in order. Each line gets its own id.
public sealed class RecordingCaptionRecords : ICaptionRecords
{
    public bool FailLines { get; set; }

    public CollectedItems<(Guid LineId, long Seq)> Lines { get; } = new();

    public CollectedItems<RecordedDelivery> Deliveries { get; } = new();

    public CollectedItems<(Guid LineId, CleanupOutcome Outcome, string? ModelId, int Ms)> Cleanups { get; } = new();

    public CollectedItems<(Guid LineId, string Text)> Sent { get; } = new();

    public CollectedItems<(Guid LineId, string Text)> Revised { get; } = new();

    public Task<Guid> LineAsync(string deckId, CaptionSegment segment, CaptionsRoomState room, DateTimeOffset receivedAt, CancellationToken cancellationToken)
    {
        var id = FailLines ? Guid.Empty : Guid.NewGuid();
        Lines.Add((id, segment.Seq));
        return Task.FromResult(id);
    }

    public Task DeliveryAsync(Guid lineId, string lang, TranslationOutcome outcome, string? translateModelId, int translateMs, int sendMs, string text, CancellationToken cancellationToken)
    {
        Deliveries.Add(new RecordedDelivery(lineId, lang, outcome, translateModelId, translateMs, text));
        return Task.CompletedTask;
    }

    public Task CleanupAsync(Guid lineId, CleanupResult result, CancellationToken cancellationToken)
    {
        Cleanups.Add((lineId, result.Outcome, result.ModelId, result.Ms));
        return Task.CompletedTask;
    }

    public Task SentAsync(Guid lineId, string text, CancellationToken cancellationToken)
    {
        Sent.Add((lineId, text));
        return Task.CompletedTask;
    }

    public Task RevisedAsync(Guid lineId, string text, CancellationToken cancellationToken)
    {
        Revised.Add((lineId, text));
        return Task.CompletedTask;
    }
}
