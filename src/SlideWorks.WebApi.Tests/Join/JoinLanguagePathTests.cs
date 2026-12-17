using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using SlideWorks.WebApi.Features.Polls.Contracts;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Join;

// C10, D28: every guest read that takes a language also answers with the catalogue code as the first path segment
// (/th/api/join/{code}/poll), in any case; an unknown segment is a 404 from the API, never the SPA shell. The query form
// stays beside it until the client sends the path. Seeded with PollSeed and TranslationRowSeed.
[TestFixture]
[CancelAfter(60000)]
public class JoinLanguagePathTests : PollTestFixture
{
    private const string THAI_QUESTION = "คำขอผสานของคุณใหญ่แค่ไหน";
    private static readonly string[] _thaiOptions = ["น้อยกว่า 50 บรรทัด", "50 ถึง 200 บรรทัด", "มากกว่า 200 บรรทัด"];

    private TranslationRowSeed Translations => new(Factory.Services);

    [SetUp]
    public void NewMinute() => Clock.Advance(TimeSpan.FromMinutes(2));

    [Test]
    public async Task GetJoin_WhenThPrefix_ShouldAnswerInThai()
    {
        var poll = await ThaiPollAsync();
        await using var guest = await GuestClient.ConnectAsync(Factory);

        var view = await ReadAsync(guest.GetPathAsync($"/th/api/join/{poll.Code}"));

        view.GetProperty("state").GetProperty("language").GetProperty("code").GetString().ShouldBe("th");
    }

    [TestCase("zh-hant")]
    [TestCase("ZH-HANT")]
    [TestCase("zh-Hant")]
    public async Task GetJoin_WhenZhHantLowerCase_ShouldUseZhHant(string segment)
    {
        var poll = await ThaiPollAsync("zh-Hant");
        await using var guest = await GuestClient.ConnectAsync(Factory);

        var view = await ReadAsync(guest.GetPathAsync($"/{segment}/api/join/{poll.Code}"));

        view.GetProperty("state").GetProperty("language").GetProperty("code").GetString().ShouldBe("zh-Hant");
    }

    [Test]
    public async Task GetJoin_WhenYuePrefix_ShouldKeepYue()
    {
        var poll = await ThaiPollAsync("yue");
        await using var guest = await GuestClient.ConnectAsync(Factory);

        var view = await ReadAsync(guest.GetPathAsync($"/yue/api/join/{poll.Code}"));

        view.GetProperty("state").GetProperty("language").GetProperty("code").GetString().ShouldBe("yue");
    }

    [TestCase("xx")]
    [TestCase("en-us")]
    public async Task GetJoin_WhenUnknownPrefix_ShouldBe404NotTheShell(string segment)
    {
        var poll = await ThaiPollAsync();
        await using var guest = await GuestClient.ConnectAsync(Factory);

        using var response = await guest.GetPathAsync($"/{segment}/api/join/{poll.Code}");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        response.Content.Headers.ContentType?.MediaType.ShouldNotBe("text/html");
    }

    [Test]
    public async Task GetJoin_WhenUnprefixed_ShouldAnswerInThePrimary()
    {
        var poll = await ThaiPollAsync();
        await using var guest = await GuestClient.ConnectAsync(Factory);

        var view = await ReadAsync(guest.GetPathAsync($"/api/join/{poll.Code}"));

        view.GetProperty("state").GetProperty("language").GetProperty("code").GetString().ShouldBe("en");
    }

    [Test]
    public async Task GetJoin_WhenQueryGiven_ShouldIgnoreItAndAnswerInThePrimary()
    {
        var poll = await ThaiPollAsync();
        await using var guest = await GuestClient.ConnectAsync(Factory);

        var view = await ReadAsync(guest.GetPathAsync($"/api/join/{poll.Code}?language=th"));

        view.GetProperty("state").GetProperty("language").GetProperty("code").GetString().ShouldBe("en");
    }

    [Test]
    public async Task GetPoll_WhenThPrefix_ShouldMergeThaiOptions()
    {
        var poll = await ThaiPollAsync();
        await Rows.RoundAsync(poll.SlideId, poll.SessionId);
        await using var guest = await JoinAsync(poll.Code);

        var view = await ReadAsync(guest.GetPathAsync($"/th/api/join/{poll.Code}/poll"));

        view.GetProperty("activity").GetProperty("question").GetString().ShouldBe(THAI_QUESTION);
        view.GetProperty("activity").GetProperty("options").EnumerateArray().Select(o => o.GetString()).ShouldBe(_thaiOptions);
    }

    [Test]
    public async Task AnswerPoll_WhenThPrefix_ShouldAnswerWithThaiView()
    {
        var poll = await ThaiPollAsync();
        var round = await Rows.RoundAsync(poll.SlideId, poll.SessionId);
        await using var guest = await JoinAsync(poll.Code);

        using var response = await guest.PutPathAsync($"/th/api/join/{poll.Code}/poll/answer", new AnswerRequest(round.Id.ToString(), [1], 5));

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement;
        body.GetProperty("error").GetString().ShouldBe("stale");
        body.GetProperty("current").GetProperty("activity").GetProperty("question").GetString().ShouldBe(THAI_QUESTION);
    }

    [Test]
    public async Task GetResponse_WhenJaPrefix_ShouldUseJapanese()
    {
        var room = await OpenResponseRoomAsync("word-cloud", "One word for how this sprint felt?");
        await Translations.SettingsAsync(room.DeckId, true, "en", "ja");
        await Translations.LinesAsync(room.DeckId, room.Slide, new Dictionary<string, IReadOnlyDictionary<string, (string Text, string From)>>
        {
            ["ja"] = new Dictionary<string, (string Text, string From)> { ["/question"] = ("このスプリントを一言で言うと?", "One word for how this sprint felt?") },
        });
        await using var guest = await JoinAsync(room.Code);

        var view = await ReadAsync(guest.GetPathAsync($"/ja/api/join/{room.Code}/slides/{room.Slide}/response"));

        view.GetProperty("question").GetString().ShouldBe("このスプリントを一言で言うと?");
    }

    [Test]
    public async Task PutOpenText_WhenPrefixed_ShouldReachTheController()
    {
        var room = await OpenResponseRoomAsync("open-text", "What would help?");
        await using var guest = await JoinAsync(room.Code);
        var body = new { round = Guid.NewGuid(), revision = 0, text = "A shared definition of done" };

        using var plain = await guest.PutPathAsync($"/api/join/{room.Code}/slides/{room.Slide}/answer", body);
        using var prefixed = await guest.PutPathAsync($"/th/api/join/{room.Code}/slides/{room.Slide}/answer", body);

        prefixed.StatusCode.ShouldBe(plain.StatusCode);
        (await prefixed.Content.ReadAsStringAsync()).ShouldBe(await plain.Content.ReadAsStringAsync());
        prefixed.Content.Headers.ContentType?.MediaType.ShouldBe("application/json");
    }

    // A poll deck with translations on for Thai (and one more language if given) and the question and options translated.
    private async Task<SeededPoll> ThaiPollAsync(params string[] more)
    {
        var poll = await SeedPollAsync();
        await Translations.SettingsAsync(poll.DeckId, true, "en", ["th", .. more]);
        await Translations.LinesAsync(poll.DeckId, poll.Slide, new Dictionary<string, IReadOnlyDictionary<string, (string Text, string From)>>
        {
            ["th"] = new Dictionary<string, (string Text, string From)>
            {
                ["/question"] = (THAI_QUESTION, PollSeed.QUESTION),
                ["/options/0"] = (_thaiOptions[0], PollSeed.OPTIONS[0]),
                ["/options/1"] = (_thaiOptions[1], PollSeed.OPTIONS[1]),
                ["/options/2"] = (_thaiOptions[2], PollSeed.OPTIONS[2]),
            },
        });
        await RefreshAudienceAsync(poll.DeckId);
        return poll;
    }

    private async Task<GuestClient> JoinAsync(string code)
    {
        var guest = await GuestClient.ConnectAsync(Factory);
        await guest.Connection.InvokeAsync<JsonElement>("JoinAudience", code);
        return guest;
    }

    private async Task<OpenRoom> OpenResponseRoomAsync(string layout, string question)
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent);
        await DeckSeed.AddSlideAsync(agent, deck, layout, JsonSerializer.Serialize(new { question }));
        using var live = await Client.PostAsync($"/api/decks/{deck}/live", null);
        using var liveBody = JsonDocument.Parse(await live.Content.ReadAsStringAsync());
        using var opened = await Client.PostAsync($"/api/decks/{deck}/slides/1/response/open", null);
        opened.EnsureSuccessStatusCode();
        return new OpenRoom(deck, liveBody.RootElement.GetProperty("code").GetString()!, 1);
    }

    private static async Task<JsonElement> ReadAsync(Task<HttpResponseMessage> request)
    {
        using var response = await request;
        var text = await response.Content.ReadAsStringAsync();
        response.StatusCode.ShouldBe(HttpStatusCode.OK, text);
        return JsonDocument.Parse(text).RootElement.Clone();
    }

    private sealed record OpenRoom(string DeckId, string Code, int Slide);
}
