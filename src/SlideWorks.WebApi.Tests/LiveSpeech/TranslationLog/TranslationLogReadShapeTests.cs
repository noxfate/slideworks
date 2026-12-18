using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using SlideWorks.WebApi.Tests.Dtos;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// The admin log's read routes (C4): shapes, codes and headers only, over a seeded talk. Ada is the admin. Which talks and
// lines come back is pinned by TranslationLogReaderTests and TranslationLogExportTests.
[TestFixture]
public class TranslationLogReadShapeTests : ApiTestFixture
{
    private const string BASE = "/api/admin/translation-log";

    protected override TestUser SignedInAs => TestUser.Ada;

    // A talk in the log: row 0 has every nullable path set, row 1 has them null.
    private async Task<string> LoggedRunAsync()
    {
        var deck = await LoggedTalks.DeckAsync(Client);
        var start = Clock.GetUtcNow();
        var run = await LoggedTalks.RunAsync(Factory.Services, deck, LoggedTalks.Full(1, start), LoggedTalks.AsHeard(2, start.AddSeconds(6)));
        return run.ToString();
    }

    [Test]
    public async Task List_WhenAdmin_ShouldMatchSample()
    {
        await LoggedRunAsync();

        using var response = await Client.GetAsync(BASE);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        JsonShape.AssertMatches(await response.Content.ReadFromJsonAsync<JsonElement>(), "admin-translation-log.json", ScreenShapes.AdminTranslationLog);
    }

    [Test]
    public async Task Talk_WhenAdmin_ShouldMatchSample()
    {
        var run = await LoggedRunAsync();

        using var response = await Client.GetAsync($"{BASE}/{run}");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var talk = await response.Content.ReadFromJsonAsync<JsonElement>();
        JsonShape.AssertMatches(talk, "admin-translation-log-talk.json", ScreenShapes.AdminTranslationLogTalk);
        talk.GetProperty("runId").GetString().ShouldBe(run);
    }

    [Test]
    public async Task Talk_WhenRunIdUppercase_ShouldAnswerWithLowercaseRunId()
    {
        var run = await LoggedRunAsync();

        using var response = await Client.GetAsync($"{BASE}/{run.ToUpperInvariant()}");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("runId").GetString().ShouldBe(run);
    }

    [Test]
    public async Task Talk_WhenRunIdNotGuid_ShouldAnswer404()
    {
        using var response = await Client.GetAsync($"{BASE}/not-a-run");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Test]
    public async Task Export_WhenCsv_ShouldSendCsvWithBomHeaderRowAndFileName()
    {
        var run = await LoggedRunAsync();
        var talk = await (await Client.GetAsync($"{BASE}/{run}")).Content.ReadFromJsonAsync<JsonElement>();
        var languages = talk.GetProperty("languages").EnumerateArray().Select(l => l.GetString()!).ToList();

        using var response = await Client.GetAsync($"{BASE}/{run}/export?format=csv");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        response.Content.Headers.ContentType!.ToString().ShouldBe("text/csv; charset=utf-8");
        response.Content.Headers.ContentDisposition!.DispositionType.ShouldBe("attachment");
        response.Content.Headers.ContentDisposition.FileName!.Trim('"')
            .ShouldMatch($@"^translation-log-\d{{4}}-\d{{2}}-\d{{2}}-{run[..8]}\.csv$");
        var bytes = await response.Content.ReadAsByteArrayAsync();
        bytes[..3].ShouldBe([0xEF, 0xBB, 0xBF]);
        var rows = Encoding.UTF8.GetString(bytes)[1..].Split("\r\n", StringSplitOptions.RemoveEmptyEntries);
        var expectedHeader = new List<string> { "seq", "at", "slide", "heard_lang", "heard", "cleaned", "revised", "cleanup_outcome" };
        languages.ForEach(l => expectedHeader.AddRange([l, $"{l}_outcome", $"{l}_model", $"{l}_ms"]));
        rows[0].ShouldBe(string.Join(',', expectedHeader));
        rows.Length.ShouldBe(1 + talk.GetProperty("lines").GetArrayLength());
    }

    [Test]
    public async Task Export_WhenJson_ShouldMatchTalkSample()
    {
        var run = await LoggedRunAsync();

        using var response = await Client.GetAsync($"{BASE}/{run}/export?format=json");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        response.Content.Headers.ContentType!.ToString().ShouldBe("application/json; charset=utf-8");
        response.Content.Headers.ContentDisposition!.DispositionType.ShouldBe("attachment");
        response.Content.Headers.ContentDisposition.FileName!.Trim('"').ShouldEndWith(".json");
        JsonShape.AssertMatches(
            JsonDocument.Parse(await response.Content.ReadAsStringAsync()).RootElement, "admin-translation-log-talk.json", ScreenShapes.AdminTranslationLogTalk);
    }

    [Test]
    public async Task Export_WhenFormatUnknown_ShouldAnswer400FormatUnknown()
    {
        using var response = await Client.GetAsync($"{BASE}/{await LoggedRunAsync()}/export?format=xml");

        (await RefusalOfAsync(response)).ShouldBe((HttpStatusCode.BadRequest, "format_unknown", "Pick csv or json."));
    }

    [TestCase("?format=")]
    [TestCase("")]
    public async Task Export_WhenFormatMissing_ShouldAnswer400FormatUnknown(string query)
    {
        using var response = await Client.GetAsync($"{BASE}/{await LoggedRunAsync()}/export{query}");

        (await RefusalOfAsync(response)).ShouldBe((HttpStatusCode.BadRequest, "format_unknown", "Pick csv or json."));
    }

    private static async Task<(HttpStatusCode Status, string? Error, string? Message)> RefusalOfAsync(HttpResponseMessage response)
    {
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (response.StatusCode, body.GetProperty("error").GetString(), body.GetProperty("message").GetString());
    }

    [Test]
    public async Task Export_WhenFormatUnknownAndTalkMissing_ShouldCheckFormatFirst()
    {
        using var response = await Client.GetAsync($"{BASE}/{Guid.Empty}/export?format=pdf");

        (await response.Content.ReadFromJsonAsync<ErrorDto>()).ShouldNotBeNull();
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }
}
