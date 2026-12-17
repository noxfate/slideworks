using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SlideWorks.WebApi.Features.Join;
using SlideWorks.WebApi.Features.OpenResponses.Contracts;
using SlideWorks.WebApi.Infrastructure;

namespace SlideWorks.WebApi.Features.OpenResponses;

// A guest's phone on a word-cloud slide (D13): GET its view and PUT its words. Open to anonymous callers, as the join
// code is the only credential. A submit with no sw_guest cookie is 404 no_session, the same as a code with no session.
[Route("api/join/{code}/slides/{slide:int}")]
[Route("{lang:uiLanguage}/api/join/{code}/slides/{slide:int}")]
[AllowAnonymous]
public class JoinWordsController(WordSubmissions words, OpenAnswers answers) : ApiControllerBase
{
    [HttpGet("response")]
    [SetsGuestCookie]
    [ProducesResponseType<GuestResponseView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public async Task<GuestResponseView> Get(string code, int slide, string? lang, [FromQuery] string? language, CancellationToken cancellationToken)
    {
        var chosen = lang is null ? language : UiLanguageRouteConstraint.CodeOf(lang); // TODO: remove the query form once the client sends the path
        var guestId = GuestCookie.From(Request);
        if (await answers.IsOpenTextAsync(code, slide, cancellationToken))
        {
            return await answers.ViewAsync(code, slide, guestId, chosen, cancellationToken);
        }
        return await words.ViewAsync(code, slide, guestId, chosen, cancellationToken);
    }

    [HttpPut("words")]
    [ProducesResponseType<StoredWords>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status409Conflict)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status429TooManyRequests)]
    public Task<StoredWords> Put(string code, int slide, WordsRequest request, CancellationToken cancellationToken)
    {
        var guestId = GuestCookie.From(Request) ?? throw new NotFoundException(GuestViews.NO_SESSION);
        return words.SubmitAsync(code, slide, guestId, request, cancellationToken);
    }
}
