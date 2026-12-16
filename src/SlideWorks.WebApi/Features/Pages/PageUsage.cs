using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Pages.Views;

namespace SlideWorks.WebApi.Features.Pages;

// One live playbook with a part on a page, the page being visible to that playbook's owner.
public sealed record PageUse(string PageId, string PlaybookId, Guid PlaybookOwnerId, string PlaybookName, Visibility PlaybookVisibility);

// The one place usedIn, othersLosing and missingIn are counted (SW-1430 C1, C2). A part shows when its page is live and
// Public or owned by the playbook's owner; the rest is missing and is not counted as a use.
public static class PageUsage
{
    // The uses of the pages whose part is not missing for the playbook's owner. A playbook counts once for a page.
    public static async Task<IReadOnlyList<PageUse>> ShownAsync(AppDbContext db, IReadOnlyCollection<string> pageIds)
    {
        var uses = await (
            from part in db.PlaybookParts.AsNoTracking()
            join playbook in db.Playbooks.AsNoTracking() on part.PlaybookId equals playbook.Id
            join page in db.Pages.AsNoTracking() on part.PageId equals page.Id
            where pageIds.Contains(page.Id) && playbook.DeletedAt == null && page.DeletedAt == null
                && (page.Visibility == Visibility.Public || page.OwnerId == playbook.OwnerId)
            select new PageUse(page.Id, playbook.Id, playbook.OwnerId, playbook.Name, playbook.Visibility)).ToListAsync();
        return [.. uses.DistinctBy(u => (u.PageId, u.PlaybookId))];
    }

    // How many live playbooks have a part on the page, shown or missing, the owner's own included (what a delete leaves missing).
    public static async Task<int> MissingInAsync(AppDbContext db, string pageId)
        => await (
            from part in db.PlaybookParts.AsNoTracking()
            join playbook in db.Playbooks.AsNoTracking() on part.PlaybookId equals playbook.Id
            where part.PageId == pageId && playbook.DeletedAt == null
            select playbook.Id).Distinct().CountAsync();

    public static PageUsedInCounts Counts(IEnumerable<PageUse> uses, string pageId, Guid? me)
    {
        var own = uses.Where(u => u.PageId == pageId).ToList();
        return new PageUsedInCounts(own.Count, own.Count(u => u.PlaybookOwnerId == me));
    }

    public static PageUsedIn UsedIn(IEnumerable<PageUse> uses, string pageId, Guid? me)
    {
        var own = uses.Where(u => u.PageId == pageId).ToList();
        return new PageUsedIn(
            [.. own.Where(u => u.PlaybookOwnerId == me).Select(u => new PagePlaybookRef(u.PlaybookId, u.PlaybookName, u.PlaybookVisibility))],
            own.Count(u => u.PlaybookOwnerId != me));
    }
}
