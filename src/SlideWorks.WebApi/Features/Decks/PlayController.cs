using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SlideWorks.WebApi.Features.Decks.Views;
using SlideWorks.WebApi.Infrastructure;

namespace SlideWorks.WebApi.Features.Decks;

// The player's one request (deck-play.json). Open to anonymous callers (K1); IDeckAccess decides, and an unknown or
// forbidden deck is 404 "Deck not found". /{lang}/api/play/{id} reads the slides in that language (K8, C10); one the deck doesn't offer reads as the primary, as
// does the unprefixed route.
[Route("api/play")]
[Route("{lang:uiLanguage}/api/play")]
public class PlayController(DeckReader reader) : ApiControllerBase
{
    [HttpGet("{id}")]
    [AllowAnonymous]
    [ProducesResponseType<DeckPlayView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public Task<DeckPlayView> Get(string id, string? lang)
        => reader.GetPlayAsync(id, lang is null ? null : UiLanguageRouteConstraint.CodeOf(lang));
}
