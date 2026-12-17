using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SlideWorks.WebApi.Features.Join;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Infrastructure;

namespace SlideWorks.WebApi.Features.Qa;

// A guest's question routes (Q4). Anonymous, and they need the sw_guest cookie: without it, 400 no_guest. A code with no
// session is 404 no_session and a miss on the join-code limit; over the limit, 429 too_many_attempts (GuestQa). A body is
// read up to its limit (AskBody, VotesBody; else 413) and bound by the framework, and the seams' results become bodies
// through QuestionResults. Each has an unprefixed route, which means the deck's primary language, and one with a
// {lang:uiLanguage} prefix (C10, D28); withdrawing a question has no language, so only the unprefixed route.
[Route("api/join/{code}/questions")]
[Route("{lang:uiLanguage}/api/join/{code}/questions")]
[AllowAnonymous]
public class JoinQuestionsController(GuestQa guests) : ApiControllerBase
{
    [HttpGet]
    [ProducesResponseType<GuestQuestionsView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status429TooManyRequests)]
    public Task<GuestQuestionsView> Get(string code, string? lang)
        => guests.ViewAsync(code, GuestCookie.From(Request), HttpContext.Connection.RemoteIpAddress, LanguageOf(lang));

    [HttpPost]
    [BodyLimit(AskBody.MAX_BYTES)]
    [ProducesResponseType<AskedQuestion>(StatusCodes.Status201Created)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status409Conflict)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status413PayloadTooLarge)]
    [ProducesResponseType<TooManyQuestions>(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Ask(string code, AskRequest request, string? lang)
        => QuestionResults.ToActionResult(await guests.AskAsync(code, GuestCookie.From(Request), request, HttpContext.Connection.RemoteIpAddress, LanguageOf(lang)));

    [HttpPut("votes")]
    [BodyLimit(VotesBody.MAX_BYTES)]
    [ProducesResponseType<MyVotes>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<StaleVotes>(StatusCodes.Status409Conflict)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status413PayloadTooLarge)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status429TooManyRequests)]
    public async Task<IActionResult> Vote(string code, VotesBody body, string? lang)
        => QuestionResults.ToActionResult(await guests.VoteAsync(code, GuestCookie.From(Request), body, HttpContext.Connection.RemoteIpAddress, LanguageOf(lang)));

    // The asker withdraws their own question (D7): 204, 404 no_question when it isn't theirs or doesn't exist, 409 answered or
    // on_screen when it can't be withdrawn now.
    [HttpDelete("~/api/join/{code}/questions/{number:int}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status409Conflict)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status429TooManyRequests)]
    public async Task<NoContentResult> Withdraw(string code, int number)
    {
        await guests.WithdrawAsync(code, GuestCookie.From(Request), number, HttpContext.Connection.RemoteIpAddress);
        return NoContent();
    }

    // The catalogue code of the route's language segment; null for the unprefixed route, which means the deck's primary.
    private static string? LanguageOf(string? lang) => lang is null ? null : UiLanguageRouteConstraint.CodeOf(lang);
}
