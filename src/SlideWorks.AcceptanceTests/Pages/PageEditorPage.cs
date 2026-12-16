namespace SlideWorks.AcceptanceTests.Pages;

// One page's editor at /playbooks/pages/{id}, or /playbooks/pages/new.
public sealed class PageEditorPage(IPage page)
{
    public const string NEW_PATH = "/playbooks/pages/new";

    public ILocator Root => page.GetByTestId("page-editor");

    // The picker and the view panel are opened from a playbook's editor; they have no page of their own.
    public ILocator Picker => page.GetByTestId("page-picker");

    public ILocator ViewPanel => page.GetByTestId("page-view-panel");

    public static string PathOf(string id) => $"/playbooks/pages/{id}";

    public async Task GotoAsync(string id) => await page.GotoAsync(PathOf(id));

    public async Task GotoNewAsync() => await page.GotoAsync(NEW_PATH);
}
