namespace SlideWorks.WebApi.Features.Pages.Mcp;

// One of the pages a short name matched, for the agent to put to the person. Owner is null for the caller's own.
public sealed record PageCandidate(string Id, string Name, string? Owner);
