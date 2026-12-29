using SlideWorks.WebApi.Features.Feedback.Views;

namespace SlideWorks.WebApi.Features.Feedback;

// Writes to a deck's feedback (SW-2070). Every method answers the deck's full feedback after the change (mirroring
// IQaSettings/QaController's settings routes), and throws NotFoundException (404, never 403, never a new exception
// type) for a failed gate or a commentId that is unknown or belongs to a different deck, checked before anything else
// is written.
public interface IFeedbackCommands
{
    // Gate: CanCommentAsync. slide is 1-based. Auto-approved on creation when the author can edit the deck (D4);
    // otherwise left pending. Throws NotFoundException ("Slide not found") for a slide number the deck doesn't have.
    Task<DeckFeedbackView> CreateAsync(string deckId, int slide, string body);

    // One level deep only. Gate: CanCommentAsync. Always auto-approved. Refused (same NotFoundException as an unknown
    // id) when commentId already has a ParentId.
    Task<DeckFeedbackView> ReplyAsync(string deckId, Guid commentId, string body);

    // Top-level only; gate: CanEditAsync. Re-approving a rejected comment overwrites the rejection; idempotent either way.
    Task<DeckFeedbackView> ApproveAsync(string deckId, Guid commentId);

    // Top-level only; gate: CanEditAsync. An empty or blank reason stores as null.
    Task<DeckFeedbackView> RejectAsync(string deckId, Guid commentId, string? reason);

    // Gate: CanCommentAsync. Idempotent: reopening an already-open comment is a no-op.
    Task<DeckFeedbackView> ReopenAsync(string deckId, Guid commentId);
}
