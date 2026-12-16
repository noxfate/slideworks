namespace SlideWorks.WebApi.Features.Playbooks.Mcp;

// list_playbooks: the caller's own playbooks and other people's public ones.
public sealed record ListPlaybooksResult(IReadOnlyList<PlaybookListEntry> Playbooks);
