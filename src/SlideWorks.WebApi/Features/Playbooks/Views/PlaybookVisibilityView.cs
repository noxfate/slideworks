using SlideWorks.WebApi.Features.Pages;

namespace SlideWorks.WebApi.Features.Playbooks.Views;

// What a visibility switch answers (src/contracts/screens/playbook-visibility.json): the new visibility and the pages it made
// public along the way.
public sealed record PlaybookVisibilityView(Visibility Visibility, IReadOnlyList<PlaybookPageRef> PagesMadePublic);
