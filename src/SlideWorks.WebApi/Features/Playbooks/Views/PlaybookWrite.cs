using System.Text.Json.Serialization;

namespace SlideWorks.WebApi.Features.Playbooks.Views;

// POST /api/playbooks: the whole form. Template is a template ref, or null for none. Parts null means the own text alone.
public sealed record PlaybookWrite(
    [property: JsonRequired] string Name,
    [property: JsonRequired] string ShortName,
    [property: JsonRequired] string Purpose,
    string? Template,
    [property: JsonRequired] string Prompt,
    [property: JsonRequired] IReadOnlyList<PlaybookInput> Inputs,
    IReadOnlyList<PlaybookPartWrite>? Parts = null,
    bool MakePagesPublic = false);
