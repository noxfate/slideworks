using System.ComponentModel;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;
using SlideWorks.WebApi.Infrastructure.Identity;
using SlideWorks.WebApi.Infrastructure.Mcp;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// delete_page: the owner removes a page (a soft delete).
[McpServerToolType]
public sealed class DeletePageTool
{
    [McpServerTool(Name = "delete_page", Destructive = true)]
    [Description("Delete a page you own (a soft delete); playbooks that use it show it as missing, and missingIn says how many. Only the owner can delete, so ask the person first.")]
    public Task<CallToolResult> DeletePage(
        IPageQueries queries,
        IPageCommands pages,
        ICurrentActor actor,
        [Description("The page's `pg_…` id, or its short name as list_pages gives it. A short name that matches more than one page is refused with the candidates: ask the person which one.")] string page)
        => McpToolErrors.Run(async () =>
        {
            var target = await PageTarget.ResolveAsync(queries, actor, page, "delete_page");
            return new DeletePageResult(true, await pages.DeleteAsync(actor, target.Id));
        });
}
