namespace SlideWorks.WebApi.Features.Pages.Views;

// What UpdateAsync changes: every field null keeps the value.
public sealed record PagePatch(string? Name = null, string? ShortName = null, string? Purpose = null, string? Text = null);
