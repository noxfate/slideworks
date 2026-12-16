using SlideWorks.WebApi.Features.Pages.Data;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Pages;

// Who can see and change a page (SW-1430 C1). The one place the rule lives.
public interface IPageAccess
{
    // The page when it is live and the caller owns it or it is Public, else null.
    Task<PageRecord?> FindVisibleAsync(ICurrentActor actor, string id);

    // The live pages the caller owns, plus other people's Public ones.
    IQueryable<PageRecord> VisibleTo(ICurrentActor actor);

    // Only the owner, and only while the page is live.
    bool CanEdit(ICurrentActor actor, PageRecord page);
}
