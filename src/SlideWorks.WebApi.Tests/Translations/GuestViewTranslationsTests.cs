using System.Net.Http.Json;
using System.Text.Json;
using SlideWorks.Core.Translations;
using SlideWorks.WebApi.Features.Join;
using SlideWorks.WebApi.Features.Translations;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Translations;

// SW-883 K5: GET /api/join/{code} lists the languages a guest can pick, with how complete each is, and is null while off.
[TestFixture]
[CancelAfter(60000)]
public class GuestViewTranslationsTests : PollTestFixture
{
    [SetUp]
    public void NewMinute() => Clock.Advance(TimeSpan.FromMinutes(2));

    [Test]
    public async Task GuestView_WhenTranslationsOn_ShouldListLanguagesWithComplete()
    {
        var poll = await SeedPollAsync();
        var seed = new TranslationRowSeed(Factory.Services);
        await seed.SettingsAsync(poll.DeckId, true, "en", "es", "th");
        await seed.LinesAsync(poll.DeckId, poll.Slide, new Dictionary<string, IReadOnlyDictionary<string, (string Text, string From)>>
        {
            ["th"] = new Dictionary<string, (string Text, string From)> { ["/question"] = ("คำถาม", PollSeed.QUESTION) },
        });

        var body = await Client.GetFromJsonAsync<JsonElement>($"/th/api/join/{poll.Code}");

        var translations = body.GetProperty("translations");
        translations.GetProperty("primary").GetString().ShouldBe("en");
        var languages = translations.GetProperty("languages").EnumerateArray().ToList();
        languages.Count.ShouldBe(16);
        languages[0].GetProperty("name").GetString().ShouldBe("English");
        languages[0].GetProperty("complete").GetInt32().ShouldBe(100);
        var es = languages.Single(l => l.GetProperty("code").GetString() == "es");
        es.GetProperty("englishName").GetString().ShouldBe("Spanish");
        es.GetProperty("complete").GetInt32().ShouldBe(0);
        var th = languages.Single(l => l.GetProperty("code").GetString() == "th");
        th.GetProperty("name").GetString().ShouldBe("ไทย");
        // One translated line (the question) of the six translatable lines in the seeded deck: 1 * 100 / 6.
        th.GetProperty("complete").GetInt32().ShouldBe(16);

        using var sample = JsonDocument.Parse(await File.ReadAllTextAsync(Path.Combine(JsonShape.ScreensDirectory(), "guest.json")));
        JsonShape.AssertMatches(translations, sample.RootElement.GetProperty("live").GetProperty("translations"), "guest.json live translations");
    }

    [Test]
    public async Task GuestView_WhenOn_ShouldList16InCatalogueOrderWithSlides()
    {
        var poll = await SeedPollAsync();
        var seed = new TranslationRowSeed(Factory.Services);
        await seed.SettingsAsync(poll.DeckId, true, "en", "es", "th");
        await seed.LinesAsync(poll.DeckId, poll.Slide, ThaiQuestion());

        var languages = await LanguagesAsync(poll.Code);

        var catalogue = LanguageCatalogue.All.Select(l => l.Code).ToList();
        languages.Select(l => l.GetProperty("code").GetString()).ShouldBe(catalogue);
        languages.Select(l => l.GetProperty("slides").GetString()).ShouldBe(catalogue.Select(code => code switch
        {
            "en" => "all",
            "th" => "some",
            _ => "none",
        }));
    }

    [Test]
    public async Task GuestView_WhenGuestReadsUnofferedThai_ShouldStillListThaiAsNone()
    {
        var poll = await SeedPollAsync();
        var seed = new TranslationRowSeed(Factory.Services);
        await seed.SettingsAsync(poll.DeckId, true, "en", "es");

        var body = await Client.GetFromJsonAsync<JsonElement>($"/th/api/join/{poll.Code}");

        var languages = body.GetProperty("translations").GetProperty("languages").EnumerateArray().ToList();
        languages.Count.ShouldBe(16);
        var th = languages.Single(l => l.GetProperty("code").GetString() == "th");
        th.GetProperty("slides").GetString().ShouldBe("none");
        th.GetProperty("complete").GetInt32().ShouldBe(0);
    }

    // D21: a deck with translations off still offers every language; only the primary has its slides.
    [Test]
    public async Task GuestView_WhenOff_ShouldListAll16WithOnlyThePrimaryAll()
    {
        var poll = await SeedPollAsync();

        var languages = await LanguagesAsync(poll.Code);

        languages.Count.ShouldBe(16);
        languages[0].GetProperty("code").GetString().ShouldBe("en");
        languages[0].GetProperty("slides").GetString().ShouldBe("all");
        languages[0].GetProperty("complete").GetInt32().ShouldBe(100);
        languages.Skip(1).Select(l => l.GetProperty("slides").GetString()).ShouldAllBe(slides => slides == "none");
        languages.Skip(1).Select(l => l.GetProperty("complete").GetInt32()).ShouldAllBe(complete => complete == 0);
    }

    [Test]
    public async Task GuestView_WhenPartlyTranslated_ShouldSaySome()
    {
        var poll = await SeedPollAsync();
        var seed = new TranslationRowSeed(Factory.Services);
        await seed.SettingsAsync(poll.DeckId, true, "en", "th");
        await seed.LinesAsync(poll.DeckId, poll.Slide, ThaiQuestion());

        var languages = await LanguagesAsync(poll.Code);

        var th = languages.Single(l => l.GetProperty("code").GetString() == "th");
        th.GetProperty("slides").GetString().ShouldBe("some");
        th.GetProperty("complete").GetInt32().ShouldBe(16);
        languages.Single(l => l.GetProperty("code").GetString() == "ja").GetProperty("slides").GetString().ShouldBe("none");
    }

    // C6: one translated line among 101 truncates to 0 % complete but is still "some".
    [Test]
    public void CoverageOf_WhenOneLineOf101Translated_ShouldBeSomeAtZeroPercent()
    {
        var coverage = TranslationCoverage.Of([new MergedSlide(JsonDocument.Parse("{}").RootElement, 0, [.. Enumerable.Range(0, 101).Select(i => new LineView($"/l{i}", "x", i == 0 ? "y" : null, i == 0 ? LineState.Current : LineState.Missing))])]);

        coverage.Complete.ShouldBe(0);
        GuestTranslationsBuilder.CoverageOf(coverage).ShouldBe(GuestSlideCoverage.Some);
        GuestTranslationsBuilder.CoverageOf(new LanguageCoverage(101, 0, 0, 101, 0)).ShouldBe(GuestSlideCoverage.None);
        GuestTranslationsBuilder.CoverageOf(new LanguageCoverage(101, 101, 0, 0, 100)).ShouldBe(GuestSlideCoverage.All);
    }

    private static Dictionary<string, IReadOnlyDictionary<string, (string Text, string From)>> ThaiQuestion() => new()
    {
        ["th"] = new Dictionary<string, (string Text, string From)> { ["/question"] = ("คำถาม", PollSeed.QUESTION) },
    };

    private async Task<List<JsonElement>> LanguagesAsync(string code)
    {
        var body = await Client.GetFromJsonAsync<JsonElement>($"/api/join/{code}");
        return [.. body.GetProperty("translations").GetProperty("languages").EnumerateArray()];
    }
}
