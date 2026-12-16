using SlideWorks.WebApi.Features.Playbooks.Data;

namespace SlideWorks.WebApi.Tests.Support;

// One part of a seeded playbook: a page (PageId, and the name it had when saved) or the playbook's own text (PageId null).
// Kind is worked out from PageId unless a test sets it, to write a row the database must refuse.
public sealed record PlaybookSeedPart(string? PageId = null, string? PageName = null, PlaybookPartKind? Kind = null)
{
    public static PlaybookSeedPart Prompt() => new();

    public static PlaybookSeedPart Page(string pageId, string pageName = "Seeded page") => new(pageId, pageName);

    // A Prompt row that names a page: the database's check refuses it.
    public static PlaybookSeedPart PromptWithPage(string pageId) => new(pageId, null, PlaybookPartKind.Prompt);
}
