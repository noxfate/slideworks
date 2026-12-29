using SlideWorks.WebApi.Features.Feedback.Views;

namespace SlideWorks.WebApi.Features.Feedback;

// The feedback on a deck (SW-2070), read by the deck page's author panel and the player's viewer panel through the same
// endpoint. Gated on IDeckAccess.CanCommentAsync: an unknown deck and a caller who may not comment both throw
// NotFoundException, so a caller can never tell the two apart (the Feature's "Refusal side effect" rule).
public interface IFeedbackReader
{
    Task<DeckFeedbackView> GetAsync(string deckId);
}
