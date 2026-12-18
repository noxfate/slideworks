namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

public interface ICaptionsLogStatus
{
    // NotFoundException(DeckReader.NOT_FOUND) when the caller can't present the deck.
    Task<CaptionsLogStatus> ForDeckAsync(string deckId, CancellationToken ct);
}
