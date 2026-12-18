using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Tests.Dtos;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// The download of one talk (SW-1462 C4, D13) over seeded rows: the CSV's exact bytes and the JSON's equality with the talk view.
[TestFixture]
public class TranslationLogExportTests : ApiTestFixture
{
    private const string BASE = "/api/admin/translation-log";
    private const string HEADER_JA = "seq,at,slide,heard_lang,heard,cleaned,revised,cleanup_outcome,ja,ja_outcome,ja_model,ja_ms";

    protected override TestUser SignedInAs => TestUser.Ada;

    [TestCase("csv")]
    [TestCase("json")]
    public async Task Export_WhenUnknownRun_ShouldAnswer404NoLog(string format)
    {
        using var response = await Client.GetAsync($"{BASE}/{Guid.NewGuid()}/export?format={format}");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
        (await response.Content.ReadFromJsonAsync<ErrorDto>())!.Error.ShouldBe("That talk has no log.");
    }

    [Test]
    public async Task Export_WhenCsv_ShouldQuoteCommasQuotesAndNewlines()
    {
        var start = Clock.GetUtcNow();
        var run = await RunAsync(new SeedLine(1, "en", 2, start, Logged: true, "say \"hi\",\nthen go", "Say \"hi\", then go.",
            CleanupOutcome: CleanupOutcome.Cleaned,
            Deliveries: [new SeedDelivery("ja", "こんにちは、行こう", TranslationOutcome.Translated, "m1", 120, 3)]));

        using var response = await Client.GetAsync($"{BASE}/{run}/export?format=csv");

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        response.Content.Headers.ContentDisposition!.FileName!.Trim('"')
            .ShouldBe($"translation-log-{start.UtcDateTime.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)}-{run.ToString()[..8]}.csv");
        (await CsvAsync(response)).ShouldBe(
            HEADER_JA + "\r\n"
            + "1,00:00,2,en,\"say \"\"hi\"\",\nthen go\",\"Say \"\"hi\"\", then go.\",,cleaned,こんにちは、行こう,translated,m1,120\r\n");
    }

    [TestCase("=1+2")]
    [TestCase("+1")]
    [TestCase("-1")]
    [TestCase("@SUM(1)")]
    public async Task Export_WhenCellStartsWithFormulaCharacter_ShouldPrefixApostrophe(string formula)
    {
        var run = await RunAsync(new SeedLine(1, "en", 1, Clock.GetUtcNow(), Logged: true, formula, "Fine.",
            Deliveries: [new SeedDelivery("ja", formula, TranslationOutcome.Translated, formula, 120, 3)]));

        using var response = await Client.GetAsync($"{BASE}/{run}/export?format=csv");

        var row = (await CsvAsync(response)).Split("\r\n")[1].Split(',');
        (row[4], row[5], row[8], row[10]).ShouldBe(($"'{formula}", "Fine.", $"'{formula}", $"'{formula}"));
    }

    [Test]
    public async Task Export_WhenLineMissedALanguage_ShouldLeaveEmptyCells()
    {
        var start = Clock.GetUtcNow();
        var run = await RunAsync(
            LoggedTalks.Full(1, start),
            new SeedLine(2, "en", 2, start.AddSeconds(6), Logged: true, "first up is search", Cleaned: null,
                Deliveries: [new SeedDelivery("ja", "検索から", TranslationOutcome.Translated, "hy-mt2-1.8b", 300, 2)]));

        using var response = await Client.GetAsync($"{BASE}/{run}/export?format=csv");

        var rows = (await CsvAsync(response)).Split("\r\n");
        rows[0].ShouldBe(HEADER_JA + ",th,th_outcome,th_model,th_ms");
        rows[2].ShouldBe("2,00:06,2,en,first up is search,,,,検索から,translated,hy-mt2-1.8b,300,,,,");
    }

    [Test]
    public async Task Export_WhenThaiText_ShouldRoundTripUtf8()
    {
        const string HEARD = "สวัสดีครับ ทุกคน";
        const string SENT = "แผนงานมีสามหัวข้อ";
        var run = await RunAsync(new SeedLine(1, "th", 1, Clock.GetUtcNow(), Logged: true, HEARD, HEARD,
            Deliveries: [new SeedDelivery("th", SENT, TranslationOutcome.Translated, "hy-mt2-1.8b", 120, 3)]));

        using var response = await Client.GetAsync($"{BASE}/{run}/export?format=csv");

        var bytes = await response.Content.ReadAsByteArrayAsync();
        bytes[..3].ShouldBe([0xEF, 0xBB, 0xBF]);
        new UTF8Encoding(false, throwOnInvalidBytes: true).GetString(bytes[3..]).Split("\r\n")[1]
            .ShouldBe($"1,00:00,1,th,{HEARD},{HEARD},,,{SENT},translated,hy-mt2-1.8b,120");
    }

    [Test]
    public async Task Export_WhenJson_ShouldEqualTalkView()
    {
        var start = Clock.GetUtcNow();
        var run = await RunAsync(LoggedTalks.Full(1, start), LoggedTalks.AsHeard(2, start.AddSeconds(6)));
        var talk = JsonNode.Parse(await Client.GetStringAsync($"{BASE}/{run}"));

        using var response = await Client.GetAsync($"{BASE}/{run}/export?format=json");

        response.Content.Headers.ContentDisposition!.FileName!.Trim('"')
            .ShouldBe($"translation-log-{start.UtcDateTime.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)}-{run.ToString()[..8]}.json");
        var exported = JsonNode.Parse(await response.Content.ReadAsStringAsync());
        JsonNode.DeepEquals(exported, talk).ShouldBeTrue($"{exported}\n{talk}");
        exported!["lines"]![1]!["deliveries"]![0]!["outcome"]!.GetValue<string>().ShouldBe("unreachable");
    }

    private async Task<Guid> RunAsync(params SeedLine[] lines)
        => await LoggedTalks.RunAsync(Factory.Services, await LoggedTalks.DeckAsync(Client), lines);

    private static async Task<string> CsvAsync(HttpResponseMessage response)
    {
        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        response.Content.Headers.ContentType!.ToString().ShouldBe("text/csv; charset=utf-8");
        var text = Encoding.UTF8.GetString(await response.Content.ReadAsByteArrayAsync());
        text[0].ShouldBe('﻿');
        return text[1..];
    }
}
