using Microsoft.AspNetCore.Mvc;
using SlideWorks.WebApi.Infrastructure;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// Whether this server logs captions (C3), from the web or a device bearer. Someone who can't present the deck gets 404.
[Route("api/decks/{id}/captions/log")]
public class CaptionsLogController(ICaptionsLogStatus status) : ApiControllerBase
{
    [HttpGet]
    [ProducesResponseType<CaptionsLogStatus>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public Task<CaptionsLogStatus> Get(string id, CancellationToken cancellationToken) => status.ForDeckAsync(id, cancellationToken);
}
