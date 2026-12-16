using Microsoft.AspNetCore.Mvc;
using SlideWorks.WebApi.Features.Playbooks.Views;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Playbooks;

// A playbook's Private or Public switch and its one-time notice (SW-1430 C3). Not an edit: no revision, no last-edit stamp.
[Route("api/playbooks")]
[PlaybookErrors]
public class PlaybookVisibilityController(IPlaybookVisibility visibility, ICurrentActor actor) : ApiControllerBase
{
    [HttpPut("{id}/visibility")]
    [ProducesResponseType<PlaybookVisibilityView>(StatusCodes.Status200OK)]
    [ProducesResponseType<PlaybookErrorResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public Task<PlaybookVisibilityView> Set(string id, PlaybookVisibilityRequest request)
        => visibility.SetAsync(actor, id, request.Visibility, request.MakePagesPublic);

    [HttpPost("notice/dismiss")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    public Task<NoContentResult> DismissNotice() => NoContentAfter(visibility.DismissNoticeAsync(actor));
}
