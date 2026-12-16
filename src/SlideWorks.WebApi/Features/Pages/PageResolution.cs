using SlideWorks.WebApi.Features.Pages.Views;

namespace SlideWorks.WebApi.Features.Pages;

// What ResolveAsync found for an id or short name: exactly one of Page (one match) or Candidates (a short name matching
// more than one visible page, such as the caller's own and a public one, which the agent puts to the person). A
// candidate's Owner is null for the actor's own.
public sealed record PageResolution(PageEditorView? Page, IReadOnlyList<PageRowView>? Candidates);
