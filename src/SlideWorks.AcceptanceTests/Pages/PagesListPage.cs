namespace SlideWorks.AcceptanceTests.Pages;

// The Pages tab of the playbooks library at /playbooks/pages, and the visibility confirmation dialog it and the editors share.
public sealed class PagesListPage(IPage page)
{
    public const string PATH = "/playbooks/pages";

    public ILocator Root => page.GetByTestId("pages-page");

    public ILocator VisibilityDialog => page.GetByTestId("page-visibility-dialog");

    public ILocator VisibilityConfirm => page.GetByTestId("page-visibility-confirm");

    public ILocator VisibilityCancel => page.GetByTestId("page-visibility-cancel");

    public async Task GotoAsync() => await page.GotoAsync(PATH);
}
