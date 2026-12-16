using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// The address of a page in the app, absolute and without a token (C2).
public static class PageUrls
{
    public static string Editor(IPublicUrls urls, string id) => $"{urls.Base}/playbooks/pages/{id}";
}
