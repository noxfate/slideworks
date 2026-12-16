using SlideWorks.WebApi.Features.Pages.Views;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// The page a tool call names: its `pg_…` id or its short name, resolved by IPageQueries. A short name that matches more than
// one visible page (yours and a public one, or two public ones) is refused with the candidates, so the agent asks the person.
public static class PageTarget
{
    public static async Task<PageEditorView> ResolveAsync(IPageQueries pages, ICurrentActor actor, string idOrShortName, string tool)
    {
        var resolution = await pages.ResolveAsync(actor, idOrShortName);
        if (resolution.Page is { } view)
        {
            return view;
        }

        throw new BadRequestException(AmbiguousText(idOrShortName, tool, CandidatesOf(resolution)));
    }

    public static IReadOnlyList<PageCandidate> CandidatesOf(PageResolution resolution)
    {
        var found = resolution.Candidates
            ?? throw new InvalidOperationException("IPageQueries.ResolveAsync answered neither a Page nor Candidates; exactly one of them must be set.");
        return [.. found.Select(c => new PageCandidate(c.Id, c.Name, c.Owner))];
    }

    // The text get_page and try_page answer, and update_page and delete_page refuse with.
    public static string AmbiguousText(string idOrShortName, string tool, IReadOnlyList<PageCandidate> candidates)
    {
        var names = string.Join("\n", candidates.Select(c => $"- {c.Id}: {c.Name}" + (c.Owner == null ? " (yours)" : $" (by {c.Owner})")));
        return $"More than one page is called '{idOrShortName}'. Ask the person which one they mean, then call {tool} with its id.\n\n{names}";
    }
}
