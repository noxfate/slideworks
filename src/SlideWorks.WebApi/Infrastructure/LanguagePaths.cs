namespace SlideWorks.WebApi.Infrastructure;

// The one place the server builds a language path segment (C10, D28): "/th", "/zh-hant", and "" for no language (the
// primary). It matches what the uiLanguage route constraint accepts, so a built link always routes.
public static class LanguagePaths
{
    public static string Segment(string? language) => language is null ? "" : $"/{language.ToLowerInvariant()}";

    // {base}/{lang}/d/{id}/{slug}, or {base}/d/{id}/{slug} for no language.
    public static string Player(string baseUrl, string deckId, string slug, string? language)
        => $"{baseUrl}{Segment(language)}/d/{Uri.EscapeDataString(deckId)}/{Uri.EscapeDataString(slug)}";

    // {base}/{lang}/render/{id}/{slide}, with the slide as given (a "{slide}" placeholder stays one).
    public static string Render(string baseUrl, string deckId, string slide, string? language)
        => $"{baseUrl}{Segment(language)}/render/{Uri.EscapeDataString(deckId)}/{slide}";
}
