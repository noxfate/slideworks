namespace SlideWorks.WebApi.Features.Playbooks;

// One playbook the notice is about: its name, how it was shared ("Link" or "Named") and how many named people it had.
public sealed record PlaybookNoticeRow(string Name, string WasAccess, int NamedCount);
