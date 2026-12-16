using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Playbooks.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Playbooks;

// A playbook's Private or Public switch and the one-time notice about the old sharing levels (SW-1430 C3, D3, D16). Not an
// edit: no revision bump and no last-edit stamp (D17). Every method is async.
public interface IPlaybookVisibility
{
    // Owner only (not_owner). Going Public refuses private_pages unless makePagesPublic.
    Task<PlaybookVisibilityView> SetAsync(ICurrentActor actor, string id, Visibility visibility, bool makePagesPublic);

    // The actor's undismissed notice, or null.
    Task<PlaybookNoticeView?> NoticeAsync(ICurrentActor actor);

    // Stamps DismissedAt on the actor's notice rows.
    Task DismissNoticeAsync(ICurrentActor actor);
}
