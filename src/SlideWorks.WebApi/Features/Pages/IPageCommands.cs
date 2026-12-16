using SlideWorks.WebApi.Features.Pages.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Pages;

// Changing pages (SW-1430 C2). Writes check the owner, then the revision, then validation, and write in one transaction;
// a refusal (PageRefusedException) writes nothing.
public interface IPageCommands
{
    // A new Private page owned by the actor.
    Task<PageEditorView> CreateAsync(ICurrentActor actor, PageWrite write);

    // Owner only. A null patch field keeps the value; revision null (MCP only) means the current one.
    Task<PageEditorView> UpdateAsync(ICurrentActor actor, string id, PagePatch patch, long? revision);

    // Owner only. Without confirm nothing is written and the view says what would happen.
    Task<PageVisibilityView> SetVisibilityAsync(ICurrentActor actor, string id, Visibility visibility, bool confirm);

    // Owner only; a soft delete. The answer is missingIn: how many live playbooks have a part on the page, the owner's own included.
    Task<int> DeleteAsync(ICurrentActor actor, string id);

    // A private copy the actor owns.
    Task<PageEditorView> DuplicateAsync(ICurrentActor actor, string id);
}
