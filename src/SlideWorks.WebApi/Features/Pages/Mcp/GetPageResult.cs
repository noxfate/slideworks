using System.Text.Json.Serialization;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// get_page: either Page (one match) or Candidates (a short name that matched more than one page); the other is left out.
public sealed record GetPageResult(
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] PageDetail? Page,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] IReadOnlyList<PageCandidate>? Candidates);
