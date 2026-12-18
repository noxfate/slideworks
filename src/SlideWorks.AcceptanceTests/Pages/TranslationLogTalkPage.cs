namespace SlideWorks.AcceptanceTests.Pages;

// One talk's translation log at /admin/translations/log/{runId}, inside the signed-in shell (SW-1462 C6).
public sealed class TranslationLogTalkPage(IPage page)
{
    public static string PathFor(string runId) => $"/admin/translations/log/{runId}";

    public ILocator Page => page.GetByTestId("translation-log-talk-page");

    public ILocator Loading => page.GetByTestId("translation-log-talk-loading");

    public ILocator Failed => page.GetByTestId("translation-log-talk-failed");

    public ILocator Retry => page.GetByTestId("translation-log-talk-retry");

    public ILocator Back => page.GetByTestId("translation-log-talk-back");

    public ILocator Title => page.GetByTestId("translation-log-talk-title");

    public ILocator Subline => page.GetByTestId("translation-log-talk-subline");

    public ILocator ModelsToggle => page.GetByTestId("translation-log-talk-models-toggle");

    public ILocator DownloadCsv => page.GetByTestId("translation-log-talk-download-csv");

    public ILocator DownloadJson => page.GetByTestId("translation-log-talk-download-json");

    public ILocator Clear => page.GetByTestId("translation-log-talk-clear");

    public ILocator Table => page.GetByTestId("translation-log-talk-table");

    public ILocator Rows => page.GetByTestId("translation-log-talk-row");

    public ILocator ClearDialog => page.GetByTestId("translation-log-talk-clear-dialog");

    public ILocator ClearConfirm => page.GetByTestId("translation-log-talk-clear-confirm");

    public ILocator ClearCancel => page.GetByTestId("translation-log-talk-clear-cancel");

    public ILocator ClearError => page.GetByTestId("translation-log-talk-clear-error");

    // Cells of one row.
    public static ILocator Heard(ILocator row) => row.GetByTestId("translation-log-talk-heard");

    public static ILocator Cleaned(ILocator row) => row.GetByTestId("translation-log-talk-cleaned");

    public static ILocator Revised(ILocator row) => row.GetByTestId("translation-log-talk-revised");

    public static ILocator CleanupOutcome(ILocator row) => row.GetByTestId("translation-log-talk-cleanup-outcome");

    public static ILocator Deliveries(ILocator row) => row.GetByTestId("translation-log-talk-delivery");

    // The delivery cell of one language: a row has one per delivery language, in ordinal order.
#pragma warning disable AG0046 // The test id is shared by every language's cell; data-lang picks one.
    public static ILocator Delivery(ILocator row, string lang) =>
        row.Locator($"[data-testid='translation-log-talk-delivery'][data-lang='{lang}']");
#pragma warning restore AG0046

    public static ILocator DeliveryModels(ILocator row) => row.GetByTestId("translation-log-talk-delivery-model");

    public async Task GotoAsync(string runId) => await page.GotoAsync(PathFor(runId));
}
