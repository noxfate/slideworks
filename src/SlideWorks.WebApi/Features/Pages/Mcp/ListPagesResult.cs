namespace SlideWorks.WebApi.Features.Pages.Mcp;

// list_pages: one page of the list and the cursor for the next, null on the last.
public sealed record ListPagesResult(IReadOnlyList<PageListEntry> Pages, string? NextCursor);
