using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.Core.Qa;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Qa;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Features.Qa.Data;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Tests.Support;
using SlideWorks.WebApi.Tests.Support.ApiOnly.TranslationEngine;

namespace SlideWorks.WebApi.Tests.Qa;

// The language a question is stored in, and what the asker's 201 says about how it reaches the speaker (Q1, D5, D6): the
// detector is FakeLanguageDetector, so each test says what it reports, and the hint it was given is what the ask passed (the
// URL's language, else the deck's primary). Translations go nowhere: FakeQuestionTranslations takes the queue call.
[TestFixture]
public class QuestionAskLanguageTests : QaTestFixture
{
    private FakeAudienceRoom Room => Factory.Services.GetRequiredService<FakeAudienceRoom>();

    private FakeLanguageDetector Detector => Factory.Services.GetRequiredService<FakeLanguageDetector>();

    protected override void ConfigureQaServices(IServiceCollection services)
    {
        FakeAudienceRoom.AddTo(services);
        FakeRoundAnswerWriter.AddTo(services);
        FakeQuestionPublisher.AddTo(services);
        FakeLanguageDetector.AddTo(services);
        FakeQuestionTranslations.AddTo(services);
    }

    [Test]
    public async Task Ask_WhenDetectorSaysTh_ShouldStoreTh()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded);
        Detector.Set("สวัสดีครับ ขอถามหน่อย", "th");

        var response = await guest.AskAsync(seeded.Code, new AskRequest("สวัสดีครับ ขอถามหน่อย", null));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        (await QuestionAsync(seeded.RoundId)).Language.ShouldBe("th");
    }

    [Test]
    public async Task Ask_WhenUnprefixed_ShouldHintThePrimary()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded);
        const string text = "Which hint does the detector get?";

        await guest.AskAsync(seeded.Code, new AskRequest(text, null));

        Detector.Calls.Single(c => c.Text == text).Hint.ShouldBe("en");
        (await QuestionAsync(seeded.RoundId)).Language.ShouldBe("en");
    }

    [Test]
    public async Task Ask_WhenThPrefix_ShouldHintTh()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded);
        const string text = "ใครเป็นคนตัดสินใจเรื่องนี้ครับ";

        (await guest.AskAsync(seeded.Code, new AskRequest(text, null), "th")).StatusCode.ShouldBe(HttpStatusCode.Created);

        Detector.Calls.Single(c => c.Text == text).Hint.ShouldBe("th");
        (await QuestionAsync(seeded.RoundId)).Language.ShouldBe("th");
    }

    [Test]
    public async Task Ask_WhenThaiNextToLatin_ShouldStoreWhatTheDetectorSays()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded);
        const string text = "ขอถามเรื่อง Kubernetes deployment หน่อยครับ";
        Detector.Set(text, "th");

        await guest.AskAsync(seeded.Code, new AskRequest(text, null), "en");

        Detector.Calls.Single(c => c.Text == text).Hint.ShouldBe("en");
        (await QuestionAsync(seeded.RoundId)).Language.ShouldBe("th");
    }

    [Test]
    public async Task Ask_WhenYue_ShouldStoreYue()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded);
        const string text = "呢個功能幾時可以用呀？";
        Detector.Set(text, "yue");

        await guest.AskAsync(seeded.Code, new AskRequest(text, null), "yue");

        (await QuestionAsync(seeded.RoundId)).Language.ShouldBe("yue");
    }

    [Test]
    public async Task Ask_WhenAskedInThForAnEnSpeaker_ShouldAnswerSentAsPending()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded);
        const string text = "ขอถามเรื่องราคาหน่อยครับ";
        Detector.Set(text, "th");

        var response = await guest.AskAsync(seeded.Code, new AskRequest(text, null));
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        var question = body.GetProperty("question");
        question.GetProperty("text").GetString().ShouldBe(text);
        question.GetProperty("translation").GetString().ShouldBe("none");
        var sentAs = question.GetProperty("sentAs");
        sentAs.GetProperty("text").ValueKind.ShouldBe(JsonValueKind.Null);
        sentAs.GetProperty("language").GetString().ShouldBe("en");
        sentAs.GetProperty("state").GetString().ShouldBe("pending");
        Queued.Queued.Items.ShouldContain($"{seeded.DeckId}/{seeded.RoundId}/0");
    }

    [Test]
    public async Task Ask_WhenQueued_ShouldPassTheStoredAskedAt()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded);
        var before = Queued.AskedAts.Items.Count;

        await guest.AskAsync(seeded.Code, new AskRequest("Does the hold start at the stored time?", null));

        var stored = await QuestionAsync(seeded.RoundId);
        Queued.AskedAts.Items.Count.ShouldBe(before + 1);
        Queued.AskedAts.Items[^1].ShouldBe(stored.AskedAt);
    }

    [Test]
    public async Task Ask_WhenAskedInTheSpeakersLanguage_ShouldAnswerNoSentAs()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded);

        var response = await guest.AskAsync(seeded.Code, new AskRequest("Is this in the speaker's language?", null));
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();

        body.GetProperty("question").GetProperty("sentAs").ValueKind.ShouldBe(JsonValueKind.Null);
    }

    private FakeQuestionTranslations Queued => Factory.Services.GetRequiredService<FakeQuestionTranslations>();

    private async Task<SeededQa> ArrangeAsync()
    {
        var seeded = await SeedQaAsync();
        Room.Set(seeded.DeckId, QaRoomRules.For(QaSettings.Default, QaSlideSwitch.On, new QaRoundState(seeded.RoundId.ToString(), 1)));
        return seeded;
    }

    private async Task<GuestClient> JoinAsync(SeededQa seeded)
    {
        var guest = await GuestClient.ConnectAsync(Factory);
        await guest.Connection.InvokeAsync<JsonElement>("JoinAudience", seeded.Code);
        return guest;
    }

    private async Task<Question> QuestionAsync(Guid roundId)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().Questions.AsNoTracking().SingleAsync(q => q.RoundId == roundId);
    }
}
