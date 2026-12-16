namespace SlideWorks.WebApi.Features.Pages.Mcp;

// The page a write tool answers: enough to name it again.
public sealed record PageRef(string Id, string ShortName, string Name, Visibility Visibility);
