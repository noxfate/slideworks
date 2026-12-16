using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Pages.Mcp;
using SlideWorks.WebApi.Features.Playbooks.Data;
using SlideWorks.WebApi.Features.Playbooks.Views;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Playbooks.Mcp;

// The `parts` argument of create_playbook and update_playbook (SW-1430 C5): "prompt" is the playbook's own text, a `pg_…` id
// is a page, anything else is a page's short name. Ids and "prompt" pass straight through, so IPlaybooks applies C3's rules
// to them. A short name is resolved first, and one that matches more than one page is refused before anything is written.
public static class PlaybookPartsArgument
{
    private const string PROMPT = "prompt";

    public static async Task<IReadOnlyList<PlaybookPartWrite>?> ToWritesAsync(IPageQueries pages, ICurrentActor actor, IReadOnlyList<string>? parts, string tool)
    {
        if (parts is null)
        {
            return null;
        }

        var writes = new List<PlaybookPartWrite>(parts.Count);
        foreach (var part in parts)
        {
            if (part == PROMPT)
            {
                writes.Add(new PlaybookPartWrite(PlaybookPartKind.Prompt));
            }
            else if (part.StartsWith("pg_", StringComparison.Ordinal))
            {
                writes.Add(new PlaybookPartWrite(PlaybookPartKind.Page, part));
            }
            else
            {
                var resolution = await pages.ResolveAsync(actor, part);
                var page = resolution.Page
                    ?? throw new BadRequestException(PageTarget.AmbiguousText(part, tool, PageTarget.CandidatesOf(resolution)));
                writes.Add(new PlaybookPartWrite(PlaybookPartKind.Page, page.Id));
            }
        }

        return writes;
    }

    // Runs a create or update. A private_pages refusal keeps the server's message and tells the agent what to do next (C5).
    public static async Task<T> WriteAsync<T>(Func<Task<T>> write)
    {
        try
        {
            return await write();
        }
        catch (PlaybookRefusedException refused) when (refused.Code == PlaybookErrorCodes.PRIVATE_PAGES)
        {
            throw new PlaybookRefusedException(refused.Code, refused.Field,
                $"{refused.Message} Ask the person whether to make those pages public, then call again with makePagesPublic: true.");
        }
    }
}
