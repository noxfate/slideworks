using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Features.TranslationEngine;

namespace SlideWorks.WebApi.Realtime.Captions;

// The stored record of each caption line and its deliveries (L9). Never throws: a failure is logged and swallowed.
public interface ICaptionRecords
{
    // Returns the stored line's id, or Guid.Empty when the line could not be stored (a failure is logged, never thrown).
    // Pass the id to DeliveryAsync; a delivery for Guid.Empty is skipped.
    Task<Guid> LineAsync(string deckId, CaptionSegment segment, CaptionsRoomState room, DateTimeOffset receivedAt, CancellationToken cancellationToken);

    // One per group send. text is the text that group was shown (the translation, or the heard text when it was not translated).
    Task DeliveryAsync(Guid lineId, string lang, TranslationOutcome outcome, string? translateModelId, int translateMs, int sendMs, string text, CancellationToken cancellationToken);

    // Records how cleanup ended for a line, once per line: a second call for the same line overwrites. Guid.Empty is skipped.
    Task CleanupAsync(Guid lineId, CleanupResult result, CancellationToken cancellationToken);

    // The text a line first went out with (its cleaned text). At most once per line, and only when the line is not dropped. Guid.Empty is skipped.
    Task SentAsync(Guid lineId, string text, CancellationToken cancellationToken);

    // The text of a sent Revision 1 (a late cleanup). At most once per line. Guid.Empty is skipped.
    Task RevisedAsync(Guid lineId, string text, CancellationToken cancellationToken);
}
