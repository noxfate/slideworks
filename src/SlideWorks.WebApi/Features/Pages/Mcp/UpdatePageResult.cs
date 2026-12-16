using SlideWorks.WebApi.Features.Pages.Views;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// update_page: the page, its revision and address, how many other people's playbooks lost it (MissingIn) and the caller's
// own public playbooks that went private with it.
public sealed record UpdatePageResult(PageRef Page, long Revision, string Url, int MissingIn, IReadOnlyList<PagePlaybookName> PlaybooksMadePrivate);
