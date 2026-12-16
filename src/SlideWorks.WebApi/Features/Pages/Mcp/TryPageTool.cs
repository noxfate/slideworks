using System.ComponentModel;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;
using SlideWorks.WebApi.Infrastructure.Identity;
using SlideWorks.WebApi.Infrastructure.Mcp;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// try_page: the brief for trying one page on its own. It builds nothing; the agent follows the brief and makes the deck.
[McpServerToolType]
public sealed class TryPageTool
{
    [McpServerTool(Name = "try_page", ReadOnly = true)]
    [Description("Try one page on its own. This builds nothing itself: the text is a brief, as if the page were a playbook with only that page in it. Follow it: ask for the inputs the page names, gather the data, build a deck titled 'Try: …' with create_deck, run check_deck and give the person the link, saying it's a try they can delete. A short name that matches more than one page answers the candidates: ask the person which one.")]
    public Task<CallToolResult> TryPage(
        IPageQueries pages,
        ICurrentActor actor,
        IPublicUrls urls,
        [Description("The page's `pg_…` id, or its short name as list_pages gives it.")] string page)
        => McpToolErrors.RunWithText(async () =>
        {
            var resolution = await pages.ResolveAsync(actor, page);
            if (resolution.Page is not { } view)
            {
                var candidates = PageTarget.CandidatesOf(resolution);
                return (PageTarget.AmbiguousText(page, "try_page", candidates), new TryPageResult(null, null, null, candidates));
            }

            var summary = new PageTrySummary(view.Id, view.ShortName, view.Name, view.Visibility, PageSource.Of(view.Owner), view.Owner, view.Revision, view.Text.Length);
            return (TryPageBrief.From(view), new TryPageResult(summary, TryPageBrief.STEPS, PageUrls.Editor(urls, view.Id), null));
        });
}
