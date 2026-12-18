using SlideWorks.WebApi.Features.TranslationEngine;

namespace SlideWorks.WebApi.Features.LiveSpeech.Data;

// One final caption line heard in a Live run (L8). RunId is made per Live start; Seq counts within it. Text is kept only when
// the line is logged or the run keeps the transcript (D4), otherwise null. Never deleted: clearing the translation log nulls
// the text and stamps LogClearedAt (SW-1462 C1). Written only under Features/LiveSpeech and Realtime/Captions.
public class CaptionLineRow
{
    public Guid Id { get; set; }

    public required string DeckId { get; set; }

    public Guid RunId { get; set; }

    public int Seq { get; set; }

    public required string Lang { get; set; }

    public int Slide { get; set; }

    public DateTimeOffset ReceivedAt { get; set; }

    public long HeardAtMs { get; set; }

    public int SttMs { get; set; }

    public required string SttModelId { get; set; }

    public double Confidence { get; set; }

    // The heard text: kept when Logged or the run keeps the transcript, else null.
    public string? Text { get; set; }

    // How cleanup ended for this line; null for lines from before cleanup existed. Written once per line (a later call overwrites).
    public CleanupOutcome? CleanupOutcome { get; set; }

    public string? CleanupModelId { get; set; }

    public int CleanupMs { get; set; }

    // Whether the translation log kept this line (SW-1462 D9): stamped once, when the line is stored, from the log switch at
    // that moment, so a switch change applies from the next line. CleanedText, RevisedText and the deliveries' Text are
    // written only for a logged line.
    public bool Logged { get; set; }

    // The text the line first went out with, after cleanup, corrections and the text rules. Null for a dropped line.
    public string? CleanedText { get; set; }

    // The text of a late-cleanup revision that was sent (Revision 1), after the text rules (SW-1462 D6).
    public string? RevisedText { get; set; }

    // UTC. When an admin cleared this line's text from the log; the row itself stays (SW-1462 D11).
    public DateTimeOffset? LogClearedAt { get; set; }
}
