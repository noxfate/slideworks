using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.Core.Qa;
using SlideWorks.WebApi.Features.Join;
using SlideWorks.WebApi.Features.Qa;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Features.Qa.Data;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Qa;

// GET /{lang}/api/join/{code}/questions in the reader's language (D1, D4, D29), over rows written by QaRowSeed: a question asked
// in another language reads from its stored translation with Original, the original with Failed for a stored failure, held
// back for others inside its 5 s hold with no row, and the original with Pending after it. The asker's own question is never
// held and carries SentAs, how the speaker (English here) reads it, and nobody else's does. A vote on a withdrawn question is
// stale. The clock is the fixture's fake, so the hold ends by advancing it; IQuestionLanguageEvents is a recording double.
[TestFixture]
[CancelAfter(60000)]
public class GuestQuestionsLanguageViewTests : QaTestFixture
{
    private const string ENGLISH = "How do you split a big change?";

    private const string THAI = "คุณแบ่งการเปลี่ยนแปลงขนาดใหญ่อย่างไร?";

    private FakeAudienceRoom Rooms => Factory.Services.GetRequiredService<FakeAudienceRoom>();

    private RecordingEvents Events => Factory.Services.GetRequiredService<RecordingEvents>();

    protected override void ConfigureQaServices(IServiceCollection services)
    {
        FakeAudienceRoom.AddTo(services);
        services.AddSingleton<RecordingEvents>();
        services.AddSingleton<IQuestionLanguageEvents>(provider => provider.GetRequiredService<RecordingEvents>());
    }

    [SetUp]
    public void NewMinute() => Clock.Advance(TimeSpan.FromMinutes(2));

    [TestCase(0, true)]
    [TestCase(4999, true)]
    [TestCase(5000, false)]
    [TestCase(5001, false)]
    public void IsHeld_WhenAskedMillisecondsAgo_ShouldHoldOnlyBeforeTheWindowEnds(int millisecondsAgo, bool held)
    {
        var now = TimeProvider.System.GetUtcNow();

        QuestionHold.IsHeld(now.AddMilliseconds(-millisecondsAgo), now).ShouldBe(held);
    }

    [Test]
    public async Task View_WhenThaiReaderAndEnglishQuestionTranslated_ShouldGiveThaiTextAndOriginal()
    {
        var qa = await LiveAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH);
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "th", THAI);
        await using var guest = await JoinAsync(qa);

        var view = await ReadAsync(guest, qa, "th", "translated");

        JsonShape.AssertMatches(view, Example("translated"), "guest-questions.json translated", ScreenShapes.GuestQuestions);
        var shown = Question(view, 1);
        shown.GetProperty("text").GetString().ShouldBe(THAI);
        shown.GetProperty("translation").GetString().ShouldBe("translated");
        shown.GetProperty("original").GetProperty("text").GetString().ShouldBe(ENGLISH);
        shown.GetProperty("original").GetProperty("language").GetString().ShouldBe("en");
    }

    [Test]
    public async Task View_WhenReaderReadsTheQuestionsLanguage_ShouldGiveNoneAndNoOriginal()
    {
        var qa = await LiveAsync();
        await QaRowSeed.QuestionAsync(qa.RoundId, THAI, language: "th");
        await using var guest = await JoinAsync(qa);

        var view = await ReadAsync(guest, qa, "th");

        var shown = Question(view, 1);
        shown.GetProperty("text").GetString().ShouldBe(THAI);
        shown.GetProperty("translation").GetString().ShouldBe("none");
        shown.GetProperty("original").ValueKind.ShouldBe(JsonValueKind.Null);
    }

    [Test]
    public async Task View_WhenTranslationFailed_ShouldGiveOriginalAndFailed()
    {
        var qa = await LiveAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH);
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "th", null, QuestionTranslationOutcome.Failed);
        await using var guest = await JoinAsync(qa);

        var view = await ReadAsync(guest, qa, "th");

        JsonShape.AssertMatches(view, Example("failed"), "guest-questions.json failed", ScreenShapes.GuestQuestions);
        var shown = Question(view, 1);
        shown.GetProperty("text").GetString().ShouldBe(ENGLISH);
        shown.GetProperty("translation").GetString().ShouldBe("failed");
        shown.GetProperty("original").ValueKind.ShouldBe(JsonValueKind.Null);
        Events.For(qa.DeckId).ShouldBeEmpty();
    }

    [Test]
    public async Task View_WhenNewQuestionInsideHold_ShouldLeaveItOutForOthersButShowTheAsker()
    {
        var qa = await LiveAsync();
        await using var asker = await JoinAsync(qa);
        await using var other = await JoinAsync(qa);
        await QaRowSeed.QuestionAsync(qa.RoundId, THAI, language: "th", guestId: asker.GuestId);

        var others = await ReadAsync(other, qa, "en");
        var mine = await ReadAsync(asker, qa, "en", "ownSentAs");

        Numbers(others).ShouldBeEmpty();
        Numbers(mine).ShouldBe([1]);
        Question(mine, 1).GetProperty("translation").GetString().ShouldBe("pending");
        Events.For(qa.DeckId).ShouldBeEmpty();
    }

    [Test]
    public async Task View_WhenHoldEndedWithoutRow_ShouldGivePendingAndTellLanguageEvents()
    {
        var qa = await LiveAsync();
        await QaRowSeed.QuestionAsync(qa.RoundId, THAI, language: "th");
        await using var guest = await JoinAsync(qa);
        Clock.Advance(QuestionHold.Window);

        var view = await ReadAsync(guest, qa, "en");

        JsonShape.AssertMatches(view, Example("pending"), "guest-questions.json pending", ScreenShapes.GuestQuestions);
        var shown = Question(view, 1);
        shown.GetProperty("text").GetString().ShouldBe(THAI);
        shown.GetProperty("translation").GetString().ShouldBe("pending");
        Events.For(qa.DeckId).ShouldBe([$"reader {qa.DeckId} en"]);
    }

    [Test]
    public async Task View_WhenTranslationArrivesAfterHold_ShouldReplaceTheTextInPlace()
    {
        var qa = await LiveAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, THAI, language: "th");
        await using var guest = await JoinAsync(qa);
        Clock.Advance(QuestionHold.Window);
        var before = await ReadAsync(guest, qa, "en");

        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", ENGLISH);
        var after = await ReadAsync(guest, qa, "en", "translated");

        Question(before, 1).GetProperty("translation").GetString().ShouldBe("pending");
        Numbers(after).ShouldBe([1]);
        Question(after, 1).GetProperty("text").GetString().ShouldBe(ENGLISH);
        Question(after, 1).GetProperty("translation").GetString().ShouldBe("translated");
        Question(after, 1).GetProperty("original").GetProperty("text").GetString().ShouldBe(THAI);
    }

    [Test]
    public async Task View_WhenTwoReadersInJaAndTh_ShouldEachGetTheirOwnText()
    {
        var qa = await LiveAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH);
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "ja", "大きな変更をどう分けますか？");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "th", THAI);
        await using var japanese = await JoinAsync(qa);
        await using var thai = await JoinAsync(qa);

        var ja = await ReadAsync(japanese, qa, "ja", "translated");
        var th = await ReadAsync(thai, qa, "th", "translated");

        Question(ja, 1).GetProperty("text").GetString().ShouldBe("大きな変更をどう分けますか？");
        Question(th, 1).GetProperty("text").GetString().ShouldBe(THAI);
    }

    [Test]
    public async Task View_WhenOwnQuestionAndSpeakerTranslationStored_ShouldGiveSentAsTranslated()
    {
        var qa = await LiveAsync();
        await using var asker = await JoinAsync(qa);
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, THAI, language: "th", guestId: asker.GuestId);
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", ENGLISH);

        var view = await ReadAsync(asker, qa, "th", "ownSentAs");

        JsonShape.AssertMatches(view, Example("ownSentAs"), "guest-questions.json ownSentAs", ScreenShapes.GuestQuestions);
        var sentAs = Question(view, 1).GetProperty("sentAs");
        sentAs.GetProperty("text").GetString().ShouldBe(ENGLISH);
        sentAs.GetProperty("language").GetString().ShouldBe("en");
        sentAs.GetProperty("state").GetString().ShouldBe("translated");
    }

    [Test]
    public async Task View_WhenOwnQuestionAndSpeakerTranslationFailed_ShouldGiveSentAsFailed()
    {
        var qa = await LiveAsync();
        await using var asker = await JoinAsync(qa);
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, THAI, language: "th", guestId: asker.GuestId);
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", null, QuestionTranslationOutcome.Failed);

        var view = await ReadAsync(asker, qa, "th", "ownSentAsFailed");

        JsonShape.AssertMatches(view, Example("ownSentAsFailed"), "guest-questions.json ownSentAsFailed", ScreenShapes.GuestQuestions);
        var sentAs = Question(view, 1).GetProperty("sentAs");
        sentAs.GetProperty("text").ValueKind.ShouldBe(JsonValueKind.Null);
        sentAs.GetProperty("state").GetString().ShouldBe("failed");
    }

    [Test]
    public async Task View_WhenOwnQuestionAndSpeakerTranslationNotStored_ShouldGiveSentAsPending()
    {
        var qa = await LiveAsync();
        await using var asker = await JoinAsync(qa);
        await QaRowSeed.QuestionAsync(qa.RoundId, THAI, language: "th", guestId: asker.GuestId);

        var view = await ReadAsync(asker, qa, "th", "ownSentAs");

        var sentAs = Question(view, 1).GetProperty("sentAs");
        sentAs.GetProperty("text").ValueKind.ShouldBe(JsonValueKind.Null);
        sentAs.GetProperty("language").GetString().ShouldBe("en");
        sentAs.GetProperty("state").GetString().ShouldBe("pending");
    }

    [Test]
    public async Task View_WhenOwnQuestionInTheSpeakersLanguage_ShouldGiveNoSentAs()
    {
        var qa = await LiveAsync();
        await using var asker = await JoinAsync(qa);
        await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH, guestId: asker.GuestId);

        var view = await ReadAsync(asker, qa, "th");

        Question(view, 1).GetProperty("sentAs").ValueKind.ShouldBe(JsonValueKind.Null);
    }

    [Test]
    public async Task View_WhenAnotherGuestsQuestion_ShouldNeverCarrySentAs()
    {
        var qa = await LiveAsync();
        await using var other = await JoinAsync(qa);
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, THAI, language: "th");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", ENGLISH);

        var view = await ReadAsync(other, qa, "th");

        Question(view, 1).GetProperty("yours").GetBoolean().ShouldBeFalse();
        Question(view, 1).GetProperty("sentAs").ValueKind.ShouldBe(JsonValueKind.Null);
    }

    [Test]
    public async Task View_WhenUnprefixed_ShouldReadInThePrimary()
    {
        var qa = await LiveAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, THAI, language: "th");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", ENGLISH);
        await using var guest = await JoinAsync(qa);

        var view = await BodyAsync(await guest.GetQuestionsAsync(qa.Code));

        JsonShape.AssertMatches(view, Example("translated"), "guest-questions.json translated", ScreenShapes.GuestQuestions);
        Question(view, 1).GetProperty("text").GetString().ShouldBe(ENGLISH);
        Question(view, 1).GetProperty("translation").GetString().ShouldBe("translated");
    }

    [Test]
    public async Task View_WhenYueReader_ShouldUseYueRows()
    {
        var qa = await LiveAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH);
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "yue", "你點樣分拆大改動？");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "zh-Hant", "你如何拆分大型變更？");
        await using var guest = await JoinAsync(qa);

        var view = await ReadAsync(guest, qa, "yue", "translated");

        Question(view, 1).GetProperty("text").GetString().ShouldBe("你點樣分拆大改動？");
        Question(view, 1).GetProperty("original").GetProperty("language").GetString().ShouldBe("en");
    }

    [Test]
    public async Task View_WhenQuestionWithdrawn_ShouldLeaveItOutEvenForTheAsker()
    {
        var qa = await LiveAsync();
        await using var asker = await JoinAsync(qa);
        await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH, guestId: asker.GuestId);
        await QaRowSeed.QuestionAsync(qa.RoundId, "Who reviews the slices?");
        await QaRowSeed.WithdrawAsync(qa.RoundId, 1);

        var view = await ReadAsync(asker, qa, "en");

        Numbers(view).ShouldBe([2]);
    }

    [Test]
    public async Task Vote_WhenPickIsAWithdrawnQuestion_ShouldAnswerStale()
    {
        var qa = await LiveAsync();
        await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH);
        await QaRowSeed.QuestionAsync(qa.RoundId, "Who reviews the slices?");
        await QaRowSeed.WithdrawAsync(qa.RoundId, 1);
        await using var guest = await JoinAsync(qa);

        var response = await guest.VoteAsync(qa.Code, new VoteRequest(qa.RoundId.ToString(), [1], 0));
        var body = await BodyAsync(response);

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        JsonShape.AssertMatches(body, Example("stale"), "question-votes.json stale", ScreenShapes.QuestionVotesStale);
        Numbers(body.GetProperty("current")).ShouldBe([2]);
    }

    [Test]
    public async Task Vote_WhenStaleOnThPrefix_ShouldGiveTheCurrentViewInThai()
    {
        var qa = await LiveAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH);
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "th", THAI);
        await using var guest = await JoinAsync(qa);

        var response = await guest.VoteAsync(qa.Code, new VoteRequest(qa.RoundId.ToString(), [1], 5), "th");
        var body = await BodyAsync(response);

        response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
        JsonShape.AssertMatches(body.GetProperty("current"), Example("translated"), "guest-questions.json translated", ScreenShapes.GuestQuestions);
        Question(body.GetProperty("current"), 1).GetProperty("text").GetString().ShouldBe(THAI);
    }

    [Test]
    public async Task Vote_WhenStoredPickIsWithdrawn_ShouldDropItFromStoredPicks()
    {
        var qa = await LiveAsync();
        await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH);
        await QaRowSeed.QuestionAsync(qa.RoundId, "Who reviews the slices?");
        await using var guest = await JoinAsync(qa);
        await QaRowSeed.VoteAsync(qa.RoundId, guest.GuestId, 1);
        await QaRowSeed.WithdrawAsync(qa.RoundId, 1);

        var response = await guest.VoteAsync(qa.Code, new VoteRequest(qa.RoundId.ToString(), [2], 1));
        var body = await BodyAsync(response);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        body.GetProperty("picks").EnumerateArray().Select(p => p.GetInt32()).ShouldBe([2]);
    }

    [Test]
    public async Task View_WhenReaderSwitchesThToJa_ShouldGivePendingUntilJaIsStored()
    {
        var qa = await LiveAsync();
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, ENGLISH);
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "th", THAI);
        await using var guest = await JoinAsync(qa);
        Clock.Advance(QuestionHold.Window);

        var th = await ReadAsync(guest, qa, "th", "translated");
        var ja = await ReadAsync(guest, qa, "ja");
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "ja", "大きな変更をどう分けますか？");
        var stored = await ReadAsync(guest, qa, "ja", "translated");

        Question(th, 1).GetProperty("translation").GetString().ShouldBe("translated");
        Question(ja, 1).GetProperty("translation").GetString().ShouldBe("pending");
        Question(ja, 1).GetProperty("text").GetString().ShouldBe(ENGLISH);
        Question(stored, 1).GetProperty("translation").GetString().ShouldBe("translated");
        Events.For(qa.DeckId).ShouldBe([$"reader {qa.DeckId} ja"]);
    }

    // QaSeed's live deck with the room pointing at its round.
    private async Task<SeededQa> LiveAsync()
    {
        var qa = await SeedQaAsync();
        Rooms.Set(qa.DeckId, new QaRoom(qa.RoundId.ToString(), QaRoomQuestions.Open, true, true, 3));
        return qa;
    }

    private async Task<GuestClient> JoinAsync(SeededQa qa)
    {
        var guest = await GuestClient.ConnectAsync(Factory);
        await guest.Connection.InvokeAsync<JsonElement>("JoinAudience", qa.Code);
        return guest;
    }

    // The GET in the language, checked against the sample's shape first (the "view" sample unless the test names another).
    private static async Task<JsonElement> ReadAsync(GuestClient guest, SeededQa qa, string language, string example = "view")
    {
        var view = await BodyAsync(await guest.GetQuestionsAsync(qa.Code, language));
        JsonShape.AssertMatches(view, Example(example), $"guest-questions.json {example}", ScreenShapes.GuestQuestions);
        return view;
    }

    private static int[] Numbers(JsonElement view) => [.. view.GetProperty("questions").EnumerateArray().Select(q => q.GetProperty("number").GetInt32())];

    private static JsonElement Question(JsonElement view, int number)
        => view.GetProperty("questions").EnumerateArray().Single(q => q.GetProperty("number").GetInt32() == number);

    private static async Task<JsonElement> BodyAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.Clone();
    }

    private static JsonElement Example(string name)
    {
        var file = name == "stale" ? "question-votes.json" : "guest-questions.json";
        using var document = JsonDocument.Parse(File.ReadAllText(Path.Combine(JsonShape.ScreensDirectory(), file)));
        return document.RootElement.GetProperty(name).Clone();
    }

    // Records each reader language the views told it about. The double is shared by the app, so a test reads only its deck's.
    private sealed class RecordingEvents : IQuestionLanguageEvents
    {
        private readonly CollectedItems<(string Deck, string Call)> _calls = new();

        public IReadOnlyList<string> For(string deckId) => [.. _calls.Items.Where(c => c.Deck == deckId).Select(c => c.Call)];

        public Task ReaderLanguageAsync(string deckId, string language, CancellationToken cancellationToken)
        {
            _calls.Add((deckId, $"reader {deckId} {language}"));
            return Task.CompletedTask;
        }

        public Task SpeakerLanguageChangedAsync(string deckId, CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
