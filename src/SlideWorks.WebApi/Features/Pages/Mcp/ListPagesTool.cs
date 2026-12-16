using System.ComponentModel;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;
using SlideWorks.WebApi.Infrastructure.Identity;
using SlideWorks.WebApi.Infrastructure.Mcp;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// list_pages: the caller's pages and other people's public ones, 50 a page, without their text.
[McpServerToolType]
public sealed class ListPagesTool
{
    [McpServerTool(Name = "list_pages", ReadOnly = true)]
    [Description("List the pages you can use: your own, then other people's public ones. A page is a block of prompt text that playbooks reuse. Each entry has its id, short name, name, what it is for, whether it is private or public, whether it is yours or public, its owner, its length and how many playbooks use it. The list has no text: pick by purpose, then call get_page. 50 a page; pass nextCursor back as cursor for the next.")]
    public Task<CallToolResult> ListPages(
        IPageQueries pages,
        ICurrentActor actor,
        [Description("Only pages whose name, short name, purpose or owner's name contains this.")] string? query = null,
        [Description("\"all\" (the default), \"yours\" or \"public\".")] string? scope = null,
        [Description("The nextCursor of the previous page of the list.")] string? cursor = null)
        => McpToolErrors.Run(async () =>
        {
            var view = await pages.ListAsync(actor, PageScopes.Parse(scope), query, cursor);
            var entries = view.Pages
                .Select(p => new PageListEntry(p.Id, p.ShortName, p.Name, p.Purpose, p.Visibility, PageSource.Of(p.Owner), p.Owner, p.Length, p.UsedIn))
                .ToList();
            return new ListPagesResult(entries, view.NextCursor);
        });
}
