namespace SlideWorks.WebApi.Features.Pages.Mcp;

// Whose a page is, as the tools word it: "yours" for the caller's own (Owner null), else "public" (a page of someone else's
// that the caller can see is always public).
public static class PageSource
{
    public static string Of(string? owner) => owner == null ? "yours" : "public";
}
