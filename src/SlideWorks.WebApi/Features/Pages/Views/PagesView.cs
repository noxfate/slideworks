namespace SlideWorks.WebApi.Features.Pages.Views;

// GET /api/pages (src/contracts/screens/pages.json). NextCursor is opaque and null on the last page.
public sealed record PagesView(IReadOnlyList<PageRowView> Pages, string? NextCursor);
