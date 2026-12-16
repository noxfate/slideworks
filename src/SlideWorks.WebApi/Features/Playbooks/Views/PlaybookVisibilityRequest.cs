using System.Text.Json.Serialization;
using SlideWorks.WebApi.Features.Pages;

namespace SlideWorks.WebApi.Features.Playbooks.Views;

// PUT /api/playbooks/{id}/visibility. MakePagesPublic makes the owner's own private pages Public in the same transaction.
public sealed record PlaybookVisibilityRequest([property: JsonRequired] Visibility Visibility, bool MakePagesPublic = false);
