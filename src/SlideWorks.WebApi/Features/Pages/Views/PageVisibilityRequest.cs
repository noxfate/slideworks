using System.Text.Json.Serialization;

namespace SlideWorks.WebApi.Features.Pages.Views;

// PUT /api/pages/{id}/visibility. Without Confirm nothing is written and the answer says what would happen.
public sealed record PageVisibilityRequest([property: JsonRequired] Visibility Visibility, bool Confirm = false);
