using System.Text.Json.Serialization;
using SlideWorks.WebApi.Features.Playbooks.Data;

namespace SlideWorks.WebApi.Features.Playbooks.Views;

// A part in a save: a page by id, or the playbook's own text (no page id).
public sealed record PlaybookPartWrite([property: JsonRequired] PlaybookPartKind Kind, string? PageId = null);
