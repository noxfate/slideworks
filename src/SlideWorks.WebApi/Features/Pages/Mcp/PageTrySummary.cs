namespace SlideWorks.WebApi.Features.Pages.Mcp;

// The page try_page names, without its text. Length is the text's length.
public sealed record PageTrySummary(
    string Id,
    string ShortName,
    string Name,
    Visibility Visibility,
    string Source,
    string? Owner,
    long Revision,
    int Length);
