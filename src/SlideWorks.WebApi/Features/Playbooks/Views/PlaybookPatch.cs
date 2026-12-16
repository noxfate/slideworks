namespace SlideWorks.WebApi.Features.Playbooks.Views;

// What UpdateAsync changes: every field null keeps the value. Inputs replaces the whole list; for Template the empty
// string clears it. Parts null keeps the list (D19); MakePagesPublic is for the parts' private-pages rule (D20).
public sealed record PlaybookPatch(
    string? Name = null,
    string? ShortName = null,
    string? Purpose = null,
    string? Prompt = null,
    IReadOnlyList<PlaybookInput>? Inputs = null,
    string? Template = null,
    IReadOnlyList<PlaybookPartWrite>? Parts = null,
    bool MakePagesPublic = false);
