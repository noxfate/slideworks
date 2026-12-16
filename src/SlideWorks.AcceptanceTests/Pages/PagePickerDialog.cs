namespace SlideWorks.AcceptanceTests.Pages;

// The picker opened from a playbook's parts list: search and scope on the left, the selected page's text on the right.
// Its sibling, the view panel, shows one page read only.
public sealed class PagePickerDialog(IPage page)
{
    public ILocator Root => page.GetByTestId("page-picker");

    public ILocator Search => Root.GetByTestId("page-picker-search");

    public ILocator TabAll => Root.GetByTestId("page-picker-tab-all");

    public ILocator TabYours => Root.GetByTestId("page-picker-tab-yours");

    public ILocator TabPublic => Root.GetByTestId("page-picker-tab-public");

    public ILocator List => Root.GetByTestId("page-picker-list");

    public ILocator Row(string id) => Root.GetByTestId($"page-picker-row-{id}");

    public ILocator InPlaybook => Root.GetByTestId("page-picker-in-playbook");

    public ILocator Empty => Root.GetByTestId("page-picker-empty");

    public ILocator LoadError => Root.GetByTestId("page-picker-load-error");

    public ILocator Retry => Root.GetByTestId("page-picker-retry");

    public ILocator LoadMore => Root.GetByTestId("page-picker-load-more");

    public ILocator Preview => Root.GetByTestId("page-picker-preview");

    public ILocator PreviewText => Root.GetByTestId("page-picker-preview-text");

    public ILocator PreviewError => Root.GetByTestId("page-picker-preview-error");

    public ILocator Add => Root.GetByTestId("page-picker-add");

    public ILocator Cancel => Root.GetByTestId("page-picker-cancel");

    public ILocator ViewPanel => page.GetByTestId("page-view-panel");

    public ILocator ViewName => ViewPanel.GetByTestId("page-view-name");

    public ILocator ViewOwner => ViewPanel.GetByTestId("page-view-owner");

    public ILocator ViewVisibility => ViewPanel.GetByTestId("page-view-visibility");

    public ILocator ViewText => ViewPanel.GetByTestId("page-view-text");

    public ILocator ViewGone => ViewPanel.GetByTestId("page-view-gone");

    public ILocator ViewClose => ViewPanel.GetByTestId("page-view-close");

    public async Task SearchAsync(string text) => await Search.FillAsync(text);

    public async Task SelectAsync(string id) => await Row(id).ClickAsync();
}
