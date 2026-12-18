using System.Text;
using System.Text.RegularExpressions;
using SlideWorks.AcceptanceTests.Journeys.Support;
using SlideWorks.AcceptanceTests.Pages;
using SlideWorks.AcceptanceTests.Support;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.AcceptanceTests.Journeys;

// SW-1462's translation log on the real app: Ada keeps the log on, Sam's phone sends finals, a guest reads Thai (the fake
// Llama answers "{text} [th]"), and Ada reads the talk back, downloads it and clears it. Ada's window is the test's Page; Sam's
// presenter window and the guest are separate browser contexts.
public class TranslationLogJourneyTests : AcceptanceTest
{
    private const string LINE = "Small batches ship sooner";
    private const string NEXT_LINE = "Ship the next one today";
    private const string SPEAKER = "Sam Rivera";
    private const int THAI_COLUMN = 1; // languages are in ordinal order: en, th (C4)
    private const float PUSH_TIMEOUT = 15_000;

    [TearDown]
    public async Task TurnTheLogOffAsync()
    {
        // Other journeys see today's behaviour: the switch is server-wide and the app is shared.
        await SignIn.AsAsync(Page, TestUser.Ada);
        var response = await Page.APIRequest.PutAsync("/api/admin/translations/log", new()
        {
            Headers = new Dictionary<string, string> { ["Origin"] = AcceptanceApp.BaseUrl },
            DataObject = new { on = false },
        });
        response.Status.ShouldBe(200, await response.TextAsync());
    }

    [Test]
    public async Task TranslationLog_WhenOnAndAGuestReadsThai_ShouldShowHeardAndTranslatedLinesThenClear()
    {
        await SignIn.AsAsync(Page, TestUser.Ada);
        var translations = new AdminTranslationsPage(Page);
        await translations.GotoAsync();
        await translations.TabLog.ClickAsync();
        await Expect(translations.LogPanel).ToBeVisibleAsync();
        await translations.LogSwitchToggle.ClickAsync();
        await Expect(translations.LogSwitchToggle).ToBeCheckedAsync();

        var deckId = await GuestLanguageSeed.CreateDeckAsync("Translation log", async (agent, id) =>
        {
            await agent.AddSlideAsync(id, "quote", new { quote = LINE, attribution = SPEAKER });
            await agent.OfferThaiAsync(id);
        });
        await using var samContext = await Browser.NewContextAsync(new() { BaseURL = AcceptanceApp.BaseUrl, ViewportSize = new() { Width = 1600, Height = 900 } });
        var samPage = await samContext.NewPageAsync();
        var joinUrl = await GoLiveAsync(samPage, deckId);
        await using var guestContext = await GuestLanguageSeed.OpenPhoneContextAsync(Browser, "en-US");
        var guest = await Talks.FollowAsync(await guestContext.NewPageAsync(), joinUrl);
        await guest.LanguageChip.ClickAsync();
        await guest.LanguageOption("ไทย").ClickAsync();
        await Expect(guest.LanguageSheet).ToHaveCountAsync(0);
        var strip = new SubtitleStrip(guest.Root.Page);
        await using var phone = await PhoneCaptionClient.JoinAsync(TestUser.Sam, deckId);

        await phone.GoLiveAsync("en");
        await phone.SendFinalAsync(1, "en", LINE);
        await phone.SendFinalAsync(2, "en", NEXT_LINE);

        await Expect(strip.Root).ToContainTextAsync($"{NEXT_LINE} [th]", new() { UseInnerText = true, Timeout = PUSH_TIMEOUT });

        await translations.GotoAsync();
        await translations.TabLog.ClickAsync();
        await Expect(translations.LogRow).ToHaveCountAsync(1, new() { Timeout = PUSH_TIMEOUT });
        await translations.LogTalkLink.ClickAsync();
        var talk = new TranslationLogTalkPage(Page);
        await Expect(talk.Page).ToBeVisibleAsync();
        await Expect(talk.Rows).ToHaveCountAsync(2, new() { Timeout = PUSH_TIMEOUT });
        await Expect(TranslationLogTalkPage.Heard(talk.Rows.Nth(0))).ToHaveTextAsync(LINE);
        await Expect(TranslationLogTalkPage.Heard(talk.Rows.Nth(1))).ToHaveTextAsync(NEXT_LINE);
        await Expect(TranslationLogTalkPage.Delivery(talk.Rows.Nth(0), THAI_COLUMN)).ToHaveTextAsync($"{LINE} [th]");
        await Expect(TranslationLogTalkPage.Delivery(talk.Rows.Nth(1), THAI_COLUMN)).ToHaveTextAsync($"{NEXT_LINE} [th]");

        var download = await Page.RunAndWaitForDownloadAsync(async () => await talk.DownloadCsv.ClickAsync());
        Regex.IsMatch(download.SuggestedFilename, @"^translation-log-\d{4}-\d{2}-\d{2}-[0-9a-f]{8}\.csv$").ShouldBeTrue(download.SuggestedFilename);
        var path = await download.PathAsync();
        var body = await File.ReadAllTextAsync(path, Encoding.UTF8);
        body.ShouldContain(LINE);
        body.ShouldContain($"{LINE} [th]");
        body.ShouldContain($"{NEXT_LINE} [th]");

        await talk.Clear.ClickAsync();
        await talk.ClearConfirm.ClickAsync();

        await Expect(translations.LogPanel).ToBeVisibleAsync(new() { Timeout = PUSH_TIMEOUT });
        await Expect(translations.LogRow).ToHaveCountAsync(0);
        await Expect(translations.LogEmpty).ToHaveTextAsync("No talks logged yet.");
    }

    [Test]
    public async Task TranslationLog_WhenOff_ShouldListNoTalk()
    {
        var deckId = await GuestLanguageSeed.CreateDeckAsync("Translation log off", (agent, id) =>
            agent.AddSlideAsync(id, "quote", new { quote = LINE, attribution = SPEAKER }));
        await using var samContext = await Browser.NewContextAsync(new() { BaseURL = AcceptanceApp.BaseUrl, ViewportSize = new() { Width = 1600, Height = 900 } });
        var samPage = await samContext.NewPageAsync();
        await GoLiveAsync(samPage, deckId);
        await using var phone = await PhoneCaptionClient.JoinAsync(TestUser.Sam, deckId);
        await phone.GoLiveAsync("en");
        await phone.SendFinalAsync(1, "en", LINE);

        await SignIn.AsAsync(Page, TestUser.Ada);
        var translations = new AdminTranslationsPage(Page);
        await translations.GotoAsync();
        await translations.TabLog.ClickAsync();

        await Expect(translations.LogEmpty).ToHaveTextAsync("The log is off. No talks are logged.");
        await Expect(translations.LogRow).ToHaveCountAsync(0);
    }

    // Sam's presenter window on the deck, live for guests; returns the join link the server gave.
    private async Task<string> GoLiveAsync(IPage page, string deckId)
    {
        await SignIn.AsAsync(page, TestUser.Sam);
        var presenter = new PresenterPage(page);
        await presenter.GotoAsync(deckId);
        await presenter.IsLiveAsync();
        await Expect(presenter.Connecting).ToHaveCountAsync(0);
        await presenter.Live.GoLive.ClickAsync();
        await Expect(presenter.Live.End).ToBeVisibleAsync();
        var joinRead = await PollJourney.ReadAsync(page, $"/api/decks/{deckId}/live", "joinUrl");
        joinRead.Status.ShouldBe(200, joinRead.Body);
        return joinRead.Value.ShouldNotBeNull();
    }
}
