using SlideWorks.WebApi.Features.Pages.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Pages;

// Reading pages (SW-1430 C2): used by the app's routes and the MCP tools alike. A page the actor may not see is
// NotFoundException.
public interface IPageQueries
{
    // One page of the list, 50 a page: the actor's own pages first, then other people's public ones, newest change first.
    // q matches name, short name, purpose and the owner's name. A bad cursor is a BadRequestException.
    Task<PagesView> ListAsync(ICurrentActor actor, PageScope scope, string? q, string? cursor);

    Task<PageEditorView> GetAsync(ICurrentActor actor, string id);

    // By id (pg_...) or short name; nothing visible is NotFoundException.
    Task<PageResolution> ResolveAsync(ICurrentActor actor, string idOrShortName);
}
