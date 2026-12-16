namespace SlideWorks.WebApi.Features.Pages.Views;

// Where a page is used: the actor's own playbooks by name, and a count of other people's live ones.
public sealed record PageUsedIn(IReadOnlyList<PagePlaybookRef> Yours, int Others);
