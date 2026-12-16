using SlideWorks.WebApi.Features.Pages.Views;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// The second step of create_page and update_page: changing who can see a page, confirmed, after its fields were saved. It is
// a separate transaction (C6); when it fails the fields stay saved and the error says so.
public static class PageVisibilityChange
{
    public static Visibility Parse(string value) => value switch
    {
        "private" => Visibility.Private,
        "public" => Visibility.Public,
        _ => throw new BadRequestException("visibility: must be private or public"),
    };

    // fieldsSaved is true when this call follows a successful create or field update: then a failure here leaves that
    // change in place and says so. When it is the only write, a refusal is the server's own words and writes nothing.
    public static async Task<PageVisibilityView> ApplyAsync(IPageCommands pages, ICurrentActor actor, string id, Visibility visibility, bool fieldsSaved)
    {
        if (!fieldsSaved)
        {
            return await pages.SetVisibilityAsync(actor, id, visibility, confirm: true);
        }

        try
        {
            return await pages.SetVisibilityAsync(actor, id, visibility, confirm: true);
        }
        catch (Exception error)
        {
            throw new BadRequestException($"The page was saved, but changing who can see it failed: {error.Message}");
        }
    }
}
