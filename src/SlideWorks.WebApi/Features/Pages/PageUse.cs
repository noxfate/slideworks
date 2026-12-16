namespace SlideWorks.WebApi.Features.Pages;

// One live playbook with a part on a page, the page being visible to that playbook's owner.
public sealed record PageUse(string PageId, string PlaybookId, Guid PlaybookOwnerId, string PlaybookName, Visibility PlaybookVisibility);
