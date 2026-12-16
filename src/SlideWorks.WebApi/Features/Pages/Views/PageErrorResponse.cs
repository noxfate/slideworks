using System.Text.Json.Serialization;

namespace SlideWorks.WebApi.Features.Pages.Views;

// The body of a refused page action: { "error": code, "field"?, "message": text }. Field is left out when the refusal is
// about the whole page.
public sealed record PageErrorResponse(
    string Error,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? Field,
    string Message);
