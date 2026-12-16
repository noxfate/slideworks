using SlideWorks.WebApi.Features.Pages.Views;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// One page in list_pages, without its text. Source is "yours" or "public"; Owner is null on the caller's own.
public sealed record PageListEntry(
    string Id,
    string ShortName,
    string Name,
    string Purpose,
    Visibility Visibility,
    string Source,
    string? Owner,
    int Length,
    PageUsedInCounts UsedIn);
