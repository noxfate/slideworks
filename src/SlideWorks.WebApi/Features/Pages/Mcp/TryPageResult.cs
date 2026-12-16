using System.Text.Json.Serialization;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// try_page: either Page, Steps and Url (one match), or Candidates (a short name that matched more than one page).
public sealed record TryPageResult(
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] PageTrySummary? Page,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<string>? Steps,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Url,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<PageCandidate>? Candidates);
