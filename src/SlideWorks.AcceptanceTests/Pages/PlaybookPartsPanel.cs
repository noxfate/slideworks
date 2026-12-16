namespace SlideWorks.AcceptanceTests.Pages;

// The parts list, length meter and "What the agent reads" panel of the playbook editor. The own text's textarea is
// PlaybookEditorPage.Prompt.
public sealed class PlaybookPartsPanel(IPage page)
{
    public ILocator Editor => page.GetByTestId("playbook-parts");

    public ILocator Part => page.GetByTestId("playbook-part");

    public ILocator PartName => page.GetByTestId("playbook-part-name");

    public ILocator PartMeta => page.GetByTestId("playbook-part-meta");

    public ILocator MoveUp => page.GetByTestId("playbook-part-up");

    public ILocator MoveDown => page.GetByTestId("playbook-part-down");

    public ILocator Remove => page.GetByTestId("playbook-part-remove");

    public ILocator View => page.GetByTestId("playbook-part-view");

    public ILocator Missing => page.GetByTestId("playbook-part-missing");

    public ILocator FindAnother => page.GetByTestId("playbook-part-find-another");

    public ILocator Add => page.GetByTestId("playbook-parts-add");

    public ILocator AddOwn => page.GetByTestId("playbook-parts-add-own");

    public ILocator AddHint => page.GetByTestId("playbook-parts-add-hint");

    public ILocator Meter => page.GetByTestId("playbook-parts-meter");

    public ILocator MeterNote => page.GetByTestId("playbook-parts-meter-note");

    public ILocator Joined => page.GetByTestId("playbook-joined");

    public ILocator JoinedText => page.GetByTestId("playbook-joined-text");

    public ILocator JoinedCounts => page.GetByTestId("playbook-joined-counts");

    public ILocator JoinedStale => page.GetByTestId("playbook-joined-stale");

    public ILocator JoinedError => page.GetByTestId("playbook-joined-error");

    public ILocator JoinedRetry => page.GetByTestId("playbook-joined-retry");

    public ILocator PrivatePagesDialog => page.GetByTestId("page-visibility-dialog");

    public ILocator MakeBothPublic => page.GetByTestId("page-visibility-confirm");
}
