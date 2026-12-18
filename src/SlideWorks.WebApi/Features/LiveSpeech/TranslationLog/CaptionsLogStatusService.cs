using Agoda.IoC.Core;
using SlideWorks.WebApi.Features.Decks;
using SlideWorks.WebApi.Features.Sharing;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// Only someone who can present the deck may ask (as SpeakerViews does); anyone else is told the deck wasn't found.
[RegisterPerRequest(For = typeof(ICaptionsLogStatus))]
public class CaptionsLogStatusService(IDeckAccess access, ICurrentActor actor, ITranslationLogSwitch logSwitch) : ICaptionsLogStatus
{
    public async Task<CaptionsLogStatus> ForDeckAsync(string deckId, CancellationToken ct)
    {
        if (!await access.CanPresentAsync(deckId, actor))
        {
            throw new NotFoundException(DeckReader.NOT_FOUND);
        }

        return new CaptionsLogStatus(await logSwitch.IsOnAsync(ct));
    }
}
