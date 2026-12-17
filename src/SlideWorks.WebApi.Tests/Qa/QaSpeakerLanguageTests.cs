using System.Net;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.Core.Qa;
using SlideWorks.WebApi.Features.Qa;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Features.Qa.Data;
using SlideWorks.WebApi.Realtime;
using SlideWorks.WebApi.Tests.Sharing;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Qa;

// The presenter's view of the questions in the speaker's language (Q4): GET /api/decks/{id}/qa over rows written by QaRowSeed.
// A question asked in another language reads from its stored translation into the speaker's language, with the language
// tile (fromLanguage) and how it reads (translation); inside its 5 s hold with no row yet it isn't listed or counted. The
// speaker's language is set through the look's captions language, never by relabelling rows. The clock is the fixture's
// fake, so the hold ends by advancing it.
[TestFixture]
[CancelAfter(60000)]
public class QaSpeakerLanguageTests : QaTestFixture
{
    [Test]
    public async Task Control_WhenThaiQuestionTranslatedToEn_ShouldShowEnTextAndFromTh()
    {
        var qa = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, "แบ่งการเปลี่ยนแปลงใหญ่อย่างไร", language: "th");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", "How do you split a big change?");

        var view = await ViewAsync(qa.DeckId);

        JsonShape.AssertMatches(view, Example("fromLanguage"), "qa-control.json fromLanguage", ScreenShapes.QaControl);
        var shown = view.GetProperty("questions").EnumerateArray().ShouldHaveSingleItem();
        shown.GetProperty("text").GetString().ShouldBe("How do you split a big change?");
        shown.GetProperty("fromLanguage").GetString().ShouldBe("th");
        shown.GetProperty("translation").GetString().ShouldBe("translated");
        view.GetProperty("speakerLanguage").GetString().ShouldBe("en");
    }

    [Test]
    public async Task Control_WhenAskedInTheSpeakersLanguage_ShouldHaveNoFromLanguage()
    {
        var qa = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(qa.RoundId, "Who reviews the slices?");

        var view = await ViewAsync(qa.DeckId);

        JsonShape.AssertMatches(view, Example("live"), "qa-control.json live", ScreenShapes.QaControl);
        var shown = view.GetProperty("questions").EnumerateArray().ShouldHaveSingleItem();
        shown.GetProperty("text").GetString().ShouldBe("Who reviews the slices?");
        shown.GetProperty("fromLanguage").ValueKind.ShouldBe(JsonValueKind.Null);
        shown.GetProperty("translation").GetString().ShouldBe("none");
    }

    [Test]
    public async Task Control_WhenSpeakerTranslationFailed_ShouldShowOriginalFailed()
    {
        var qa = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, "ทำไมต้องแบ่งงาน", language: "th");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", null, QuestionTranslationOutcome.Failed);

        var view = await ViewAsync(qa.DeckId);

        JsonShape.AssertMatches(view, Example("fromLanguage"), "qa-control.json fromLanguage", ScreenShapes.QaControl);
        var shown = view.GetProperty("questions").EnumerateArray().ShouldHaveSingleItem();
        shown.GetProperty("text").GetString().ShouldBe("ทำไมต้องแบ่งงาน");
        shown.GetProperty("fromLanguage").GetString().ShouldBe("th");
        shown.GetProperty("translation").GetString().ShouldBe("failed");
    }

    [Test]
    public async Task Control_WhenNewThaiQuestionInsideHold_ShouldLeaveItOutOfQuestionsAndCounts()
    {
        var qa = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(qa.RoundId, "Asked in English");
        await QaRowSeed.QuestionAsync(qa.RoundId, "คำถามใหม่", language: "th");

        var view = await ViewAsync(qa.DeckId);

        JsonShape.AssertMatches(view, Example("live"), "qa-control.json live", ScreenShapes.QaControl);
        view.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("number").GetInt32()).ShouldBe([1]);
        view.GetProperty("counts").GetProperty("open").GetInt32().ShouldBe(1);
    }

    [Test]
    public async Task Control_WhenReviewOnAndHeld_ShouldEnterToReviewOnlyAfterTheHold()
    {
        var qa = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(qa.RoundId, "คำถามที่รอตรวจ", QuestionState.Waiting, language: "th");

        var during = await ViewAsync(qa.DeckId);
        Clock.Advance(QuestionHold.Window);
        var after = await ViewAsync(qa.DeckId);

        JsonShape.AssertMatches(after, Example("notTranslated"), "qa-control.json notTranslated", ScreenShapes.QaControl);
        during.GetProperty("questions").GetArrayLength().ShouldBe(0);
        during.GetProperty("counts").GetProperty("waiting").GetInt32().ShouldBe(0);
        var shown = after.GetProperty("questions").EnumerateArray().ShouldHaveSingleItem();
        shown.GetProperty("state").GetString().ShouldBe("waiting");
        shown.GetProperty("text").GetString().ShouldBe("คำถามที่รอตรวจ");
        shown.GetProperty("translation").GetString().ShouldBe("pending");
        after.GetProperty("counts").GetProperty("waiting").GetInt32().ShouldBe(1);
    }

    [Test]
    public async Task Control_WhenTranslationLandsAfterTheHold_ShouldReplaceTheText()
    {
        var qa = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, "ช้าไปหน่อย", language: "th");
        Clock.Advance(QuestionHold.Window);
        var pending = await ViewAsync(qa.DeckId);

        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", "A little late");
        var landed = await ViewAsync(qa.DeckId);

        JsonShape.AssertMatches(pending, Example("notTranslated"), "qa-control.json notTranslated", ScreenShapes.QaControl);
        pending.GetProperty("questions")[0].GetProperty("text").GetString().ShouldBe("ช้าไปหน่อย");
        pending.GetProperty("questions")[0].GetProperty("translation").GetString().ShouldBe("pending");
        landed.GetProperty("questions")[0].GetProperty("text").GetString().ShouldBe("A little late");
        landed.GetProperty("questions")[0].GetProperty("translation").GetString().ShouldBe("translated");
    }

    [Test]
    public async Task Control_WhenCaptionsLanguageIsJa_ShouldUseJaRowsAndSayJa()
    {
        var qa = await SeedQaAsync();
        await new TranslationRowSeed(Factory.Services).SettingsAsync(qa.DeckId, true, "en", "ja");
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, "แบ่งอย่างไร", language: "th");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", "How to split?");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "ja", "どう分けますか？");
        await PutLookAsync(qa.DeckId, """{ "chrome": { "captionsLanguage": "ja" } }""");

        var view = await ViewAsync(qa.DeckId);

        JsonShape.AssertMatches(view, Example("fromLanguage"), "qa-control.json fromLanguage", ScreenShapes.QaControl);
        view.GetProperty("speakerLanguage").GetString().ShouldBe("ja");
        view.GetProperty("questions")[0].GetProperty("text").GetString().ShouldBe("どう分けますか？");
        view.GetProperty("questions")[0].GetProperty("fromLanguage").GetString().ShouldBe("th");
    }

    [Test]
    public async Task Control_WhenNotLive_ShouldStillCarrySpeakerLanguage()
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        await new TranslationRowSeed(Factory.Services).SettingsAsync(deck, true, "th", "en");

        var view = await ViewAsync(deck);

        JsonShape.AssertMatches(view, Example("notLive"), "qa-control.json notLive", ScreenShapes.QaControl);
        view.GetProperty("live").GetBoolean().ShouldBeFalse();
        view.GetProperty("speakerLanguage").GetString().ShouldBe("th");
    }

    [Test]
    public async Task Control_WhenYueQuestionForEnSpeaker_ShouldSayFromYue()
    {
        var qa = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, "點樣拆細個改動？", language: "yue");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", "How do you split a change?");

        var view = await ViewAsync(qa.DeckId);

        JsonShape.AssertMatches(view, Example("fromLanguage"), "qa-control.json fromLanguage", ScreenShapes.QaControl);
        var shown = view.GetProperty("questions").EnumerateArray().ShouldHaveSingleItem();
        shown.GetProperty("fromLanguage").GetString().ShouldBe("yue");
        shown.GetProperty("text").GetString().ShouldBe("How do you split a change?");
    }

    [Test]
    public async Task Control_WhenAQuestionWasWithdrawn_ShouldLeaveItOut()
    {
        var qa = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(qa.RoundId, "Kept");
        await QaRowSeed.QuestionAsync(qa.RoundId, "Withdrawn");
        await QaRowSeed.WithdrawAsync(qa.RoundId, 2);

        var view = await ViewAsync(qa.DeckId);

        view.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("text").GetString()).ShouldBe(["Kept"]);
    }

    [Test]
    public async Task Publish_WhenQuestionHeld_ShouldLeaveItOutOfTheTally()
    {
        var qa = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(qa.RoundId, "Asked in English");
        await QaRowSeed.QuestionAsync(qa.RoundId, "คำถามใหม่", language: "th");

        var published = await PublishAsync(qa.DeckId);

        var tally = published.OfType<QuestionTally>().ShouldHaveSingleItem();
        tally.Votes.Select(v => v.Number).ShouldBe([1]);
        published.OfType<QuestionControl>().ShouldHaveSingleItem().Control.Questions.Select(q => q.Number).ShouldBe([1]);
    }

    private async Task<JsonElement> ViewAsync(string deckId)
    {
        var response = await Client.GetAsync($"/api/decks/{deckId}/qa");
        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.Clone();
    }

    private async Task PutLookAsync(string deck, string body)
    {
        using var response = await Client.PutAsync($"/api/decks/{deck}/look", new StringContent(body, Encoding.UTF8, "application/json"));
        response.StatusCode.ShouldBe(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
    }

    // Publishes the deck and returns the Q&A events it sent, read through a subscription ended at a marker (as QuestionPublisherTests).
    private async Task<IReadOnlyList<AudienceEvent>> PublishAsync(string deck)
    {
        var bus = Factory.Services.GetRequiredService<IAudienceEvents>();
        var received = Channel.CreateUnbounded<AudienceEvent>();
        using var subscription = bus.Subscribe(deck, e => received.Writer.WriteAsync(e).AsTask());
        await Factory.Services.GetRequiredService<IQuestionPublisher>().PublishAsync(deck);
        var marker = new AudienceEnded(deck);
        await bus.PublishAsync(marker);
        var events = new List<AudienceEvent>();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        for (var next = await received.Reader.ReadAsync(timeout.Token); !ReferenceEquals(next, marker); next = await received.Reader.ReadAsync(timeout.Token))
        {
            if (next is QuestionControl or QuestionTally)
            {
                events.Add(next);
            }
        }
        return events;
    }

    private static JsonElement Example(string name)
    {
        using var document = JsonDocument.Parse(File.ReadAllText(Path.Combine(JsonShape.ScreensDirectory(), "qa-control.json")));
        return document.RootElement.GetProperty(name).Clone();
    }
}
