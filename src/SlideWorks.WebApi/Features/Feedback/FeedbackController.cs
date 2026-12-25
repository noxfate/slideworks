using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Feedback.Views;
using SlideWorks.WebApi.Infrastructure;

namespace SlideWorks.WebApi.Features.Feedback;

public sealed record AddCommentRequest([property: JsonRequired] string Text);
public sealed record EditCommentRequest([property: JsonRequired] string Text);

[Route("api/decks/{id}")]
public class FeedbackController(FeedbackAccess access, ISlideComments comments, SlideCommentViews views, AppDbContext db)
    : ApiControllerBase
{
    [HttpGet("feedback")]
    [ProducesResponseType<DeckFeedbackView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public async Task<DeckFeedbackView> GetFeedback(string id)
    {
        await access.RequireEditAsync(id);
        var list = await comments.ListForDeckAsync(id);
        var slideNumbers = await SlideNumbersAsync(id);
        return views.ForDeck(list, slideNumbers);
    }

    [HttpPost("slides/{slide:int:min(1)}/feedback")]
    [ProducesResponseType<SlideCommentView>(StatusCodes.Status201Created)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public async Task<ObjectResult> Add(string id, int slide, [FromBody] AddCommentRequest body)
    {
        await access.RequireEditAsync(id);
        var authorId = await access.ActorUserIdAsync();
        var authorName = access.ActorName();
        var comment = await comments.AddAsync(id, slide, authorId, authorName, body.Text);
        return StatusCode(StatusCodes.Status201Created, views.From(comment));
    }

    [HttpPut("slides/{slide:int:min(1)}/feedback/{cid:guid}")]
    [ProducesResponseType<SlideCommentView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status409Conflict)]
    public async Task<SlideCommentView> Edit(string id, int slide, Guid cid, [FromBody] EditCommentRequest body)
    {
        await access.RequireEditAsync(id);
        var actorId = await access.ActorUserIdAsync();
        var comment = await comments.EditAsync(id, slide, cid, actorId, body.Text);
        return views.From(comment);
    }

    [HttpDelete("slides/{slide:int:min(1)}/feedback/{cid:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public async Task<NoContentResult> Delete(string id, int slide, Guid cid)
    {
        await access.RequireEditAsync(id);
        var actorId = await access.ActorUserIdAsync();
        await comments.DeleteAsync(id, slide, cid, actorId);
        return NoContent();
    }

    [HttpPost("slides/{slide:int:min(1)}/feedback/{cid:guid}/resolve")]
    [ProducesResponseType<SlideCommentView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status409Conflict)]
    public async Task<SlideCommentView> Resolve(string id, int slide, Guid cid)
    {
        await access.RequireOwnerAsync(id);
        var comment = await comments.ResolveAsync(id, slide, cid);
        return views.From(comment);
    }

    [HttpPost("slides/{slide:int:min(1)}/feedback/{cid:guid}/reject")]
    [ProducesResponseType<SlideCommentView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status409Conflict)]
    public async Task<SlideCommentView> Reject(string id, int slide, Guid cid)
    {
        await access.RequireOwnerAsync(id);
        var comment = await comments.RejectAsync(id, slide, cid);
        return views.From(comment);
    }

    private async Task<IReadOnlyDictionary<Guid, int>> SlideNumbersAsync(string deckId)
    {
        var slides = await db.Slides.AsNoTracking()
            .Where(s => s.DeckId == deckId && s.DeletedAt == null)
            .Select(s => new { s.Id, s.Position })
            .ToListAsync();
        return slides.ToDictionary(s => s.Id, s => s.Position + 1);
    }
}
