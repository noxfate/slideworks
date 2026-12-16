namespace SlideWorks.WebApi.Features.Pages.Mcp;

// create_page: the page, its revision and its address in the app.
public sealed record CreatePageResult(PageRef Page, long Revision, string Url);
