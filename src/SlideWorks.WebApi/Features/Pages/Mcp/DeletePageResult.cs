namespace SlideWorks.WebApi.Features.Pages.Mcp;

// delete_page: always true; a refusal is a tool error. MissingIn counts every live playbook that had a part on the page.
public sealed record DeletePageResult(bool Deleted, int MissingIn);
