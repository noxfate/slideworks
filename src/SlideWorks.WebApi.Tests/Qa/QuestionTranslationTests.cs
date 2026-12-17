using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.Core.Qa;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Polls.Contracts;
using SlideWorks.WebApi.Features.Qa;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Features.Qa.Data;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Tests.Support;
using SlideWorks.WebApi.Tests.Support.ApiOnly.TranslationEngine;

namespace SlideWorks.WebApi.Tests.Qa;

// Translating each new question for every reader (Q1): a guest asks through POST /api/join/{code}/questions and the real
// QuestionAsking and QuestionTranslations, with guests seated in a language through the hub (SetLanguage), never by
// relabelling rows. The translator is GatedTranslator and the detector FakeLanguageDetector, the publisher a counting double.
// The app, and so every double, is shared by the fixture: each test asks texts of its own on a deck of its own, and the
// languages a test holds, fails or throws for are its own (ko, de, fr, es, nl, it, pt), because a gate stays on for the app.
[TestFixture]
[CancelAfter(60000)]
public class QuestionTranslationTests : QaTestFixture
{
    private FakeAudienceRoom Room => Factory.Services.GetRequiredService<FakeAudienceRoom>();

    private GatedTranslator Translator => Factory.Services.GetRequiredService<GatedTranslator>();

    private FakeLanguageDetector Detector => Factory.Services.GetRequiredService<FakeLanguageDetector>();

    // The ko calls so far: the app's translator is shared, so a test gates the calls after these.
    private int KoCalls => Translator.Requests.Items.Count(r => r.To == "ko");

    private CountingPublisher Published => Factory.Services.GetRequiredService<CountingPublisher>();

    protected override void ConfigureQaServices(IServiceCollection services)
    {
        FakeAudienceRoom.AddTo(services);
        FakeRoundAnswerWriter.AddTo(services);
        FakeLanguageDetector.AddTo(services);
        services.AddSingleton<CountingPublisher>().AddSingleton<IQuestionPublisher>(provider => provider.GetRequiredService<CountingPublisher>());
        services.AddSingleton<GatedTranslator>().AddSingleton<ITranslator>(provider => provider.GetRequiredService<GatedTranslator>());
    }

    [Test]
    public async Task Ask_WhenGuestsReadJaAndSpeakerReadsEn_ShouldStoreEnAndJa()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "ja");
        var text = ThaiText("one");

        (await AskAsync(guest, seeded, text)).StatusCode.ShouldBe(HttpStatusCode.Created);
        await Published.WhenAsync(seeded.DeckId, 3);

        var requests = Translator.Requests.Items.Where(r => r.Text == text).ToList();
        requests.Select(r => r.To).Order().ShouldBe(["en", "ja"]);
        requests.ShouldAllBe(r => r.From == "th" && r.Source == TranslationSource.Live && !r.DetectFrom);
        var stored = await TranslationsAsync(seeded.RoundId);
        stored.Select(t => (t.Position, t.Language, t.Outcome, t.Text)).ShouldBe(
            [(0, "en", QuestionTranslationOutcome.Translated, $"{text} [en]"), (0, "ja", QuestionTranslationOutcome.Translated, $"{text} [ja]")],
            ignoreOrder: true);
    }

    [Test]
    public async Task Ask_WhenEveryoneReadsTheQuestionsLanguage_ShouldCallNothing()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, null);
        var own = "How do you split a big change?";

        (await AskAsync(guest, seeded, own)).StatusCode.ShouldBe(HttpStatusCode.Created);
        // The next question is in Thai, so it is translated into en; it is taken after the first, which it proves was finished.
        var next = ThaiText("next");
        (await AskAsync(guest, seeded, next)).StatusCode.ShouldBe(HttpStatusCode.Created);
        await Published.WhenAsync(seeded.DeckId, 3);

        Translator.Requests.Items.Where(r => r.Text == own).ShouldBeEmpty();
        Translator.Requests.Items.Where(r => r.Text == next).Select(r => r.To).ShouldBe(["en"]);
        (await TranslationsAsync(seeded.RoundId)).ShouldHaveSingleItem().Position.ShouldBe(1);
    }

    [Test]
    public async Task Ask_WhenOneTargetFails_ShouldStoreFailedAndNotRetry()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "it");
        Translator.Fail("it", TranslationOutcome.NotConfigured);
        var text = ThaiText("fails");

        await AskAsync(guest, seeded, text);
        await Published.WhenAsync(seeded.DeckId, 3);

        var stored = (await TranslationsAsync(seeded.RoundId)).ToDictionary(t => t.Language);
        stored["it"].Outcome.ShouldBe(QuestionTranslationOutcome.Failed);
        stored["it"].Text.ShouldBeNull();
        stored["it"].ModelId.ShouldBe("test-model");
        stored["en"].Outcome.ShouldBe(QuestionTranslationOutcome.Translated);
        Translator.Requests.Items.Count(r => r.Text == text && r.To == "it").ShouldBe(1);
    }

    [Test]
    public async Task Ask_WhenTranslatorThrows_ShouldStoreFailed()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "pt");
        Translator.Throw("pt");
        var text = ThaiText("throws");

        (await AskAsync(guest, seeded, text)).StatusCode.ShouldBe(HttpStatusCode.Created);
        await Published.WhenAsync(seeded.DeckId, 3);

        var stored = (await TranslationsAsync(seeded.RoundId)).ToDictionary(t => t.Language);
        stored["pt"].Outcome.ShouldBe(QuestionTranslationOutcome.Failed);
        stored["pt"].Text.ShouldBeNull();
        stored["pt"].ModelId.ShouldBeNull();
        stored["en"].Outcome.ShouldBe(QuestionTranslationOutcome.Translated);
    }

    [Test]
    public async Task Ask_WhenATranslationIsStored_ShouldBumpTheRevisionAndPublish()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "vi");
        Translator.Hold("vi");
        var revisions = Factory.Services.GetRequiredService<QaRevisions>();
        var before = await revisions.CurrentAsync(seeded.RoundId.ToString());

        await AskAsync(guest, seeded, ThaiText("bump"));
        await Published.WhenAsync(seeded.DeckId, 2);

        // The ask bumped once and the stored en row once more; vi is still out.
        var withEn = await revisions.CurrentAsync(seeded.RoundId.ToString());
        withEn.ShouldBe(before + 2);
        (await TranslationsAsync(seeded.RoundId)).ShouldHaveSingleItem().Language.ShouldBe("en");
        await Translator.WhenCalled("vi", 1);
        Translator.ReleaseCall("vi", 0);
        await Published.WhenAsync(seeded.DeckId, 3);

        (await revisions.CurrentAsync(seeded.RoundId.ToString())).ShouldBe(withEn + 1);
        Published.CallsFor(seeded.DeckId).ShouldBe(3);
        (await TranslationsAsync(seeded.RoundId)).Count.ShouldBe(2);
    }

    [Test]
    public async Task Ask_WhenTranslated_ShouldStoreTheEnginesLatency()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "ja");
        Translator.Latency("ja", 321);

        await AskAsync(guest, seeded, ThaiText("latency"));
        await Published.WhenAsync(seeded.DeckId, 3);

        var stored = (await TranslationsAsync(seeded.RoundId)).ToDictionary(t => t.Language);
        stored["ja"].Ms.ShouldBe(321);
        stored["en"].Ms.ShouldBe(0);
    }

    [Test]
    public async Task Queue_WhenRequestPathWasSlow_ShouldEndTheHoldFiveSecondsAfterAskedAt()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "ko");
        Translator.Hold("ko");
        var calls = KoCalls;
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Slow request path?");
        Clock.Advance(TimeSpan.FromSeconds(3));

        await Factory.Services.GetRequiredService<IQuestionTranslations>().QueueAsync(seeded.DeckId, seeded.RoundId, 0, Clock.GetUtcNow() - TimeSpan.FromSeconds(3), CancellationToken.None);
        await Translator.WhenCalled("ko", calls + 1);
        Clock.Advance(TimeSpan.FromSeconds(1));
        Published.CallsFor(seeded.DeckId).ShouldBe(0);
        Clock.Advance(TimeSpan.FromSeconds(1));
        await Published.WhenAsync(seeded.DeckId, 1);

        // The question is in en, so ko is the only target; the hold ended 5 s after AskedAt, 2 s after queueing.
        Published.CallsFor(seeded.DeckId).ShouldBe(1);
        Translator.ReleaseCall("ko", calls);
    }

    [Test]
    public async Task Queue_WhenCalled_ShouldReturnAtOnceWithoutTouchingTheDatabase()
    {
        var seeded = await ArrangeAsync();
        // No question row exists for this position: only a read of the database would notice, and QueueAsync is already done.
        var task = Factory.Services.GetRequiredService<IQuestionTranslations>()
            .QueueAsync(seeded.DeckId, seeded.RoundId, 41, Clock.GetUtcNow(), CancellationToken.None);

        task.IsCompletedSuccessfully.ShouldBeTrue();
        await Task.CompletedTask;
    }

    [Test]
    public async Task Hold_WhenQueuedItemHasNoTargets_ShouldNotPublishAtHoldEnd()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "ko");
        Translator.Hold("ko");
        var calls = KoCalls;
        await AskAsync(guest, seeded, ThaiText("slow head"));
        await Published.WhenAsync(seeded.DeckId, 2);
        await Translator.WhenCalled("ko", calls + 1);
        // A question that is already translated for everyone, queued behind the slow one.
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Nothing to translate?");
        await QaRowSeed.TranslationAsync(seeded.RoundId, 1, "ko", "ไม่มีอะไรต้องแปล");
        await Factory.Services.GetRequiredService<IQuestionTranslations>().QueueAsync(seeded.DeckId, seeded.RoundId, 1, Clock.GetUtcNow(), CancellationToken.None);

        Clock.Advance(QuestionHold.Window);
        await Published.WhenAsync(seeded.DeckId, 3);
        Translator.ReleaseCall("ko", calls);
        await Published.WhenAsync(seeded.DeckId, 4);
        // A sentinel behind it: ask, en and ko publish three more; a publish from the empty item would make it eight.
        await AskAsync(guest, seeded, ThaiText("sentinel"));
        await Translator.WhenCalled("ko", calls + 2);
        Translator.ReleaseCall("ko", calls + 1);
        await Published.WhenAsync(seeded.DeckId, 7);

        Published.CallsFor(seeded.DeckId).ShouldBe(7);
    }

    [Test]
    public async Task Ask_WhenHoldEndsBeforeJaIsStored_ShouldBumpOnceAtFiveSeconds()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "de");
        Translator.Hold("de");
        var revisions = Factory.Services.GetRequiredService<QaRevisions>();

        await AskAsync(guest, seeded, ThaiText("hold"));
        await Published.WhenAsync(seeded.DeckId, 2);
        await Translator.WhenCalled("de", 1);
        var before = await revisions.CurrentAsync(seeded.RoundId.ToString());
        Clock.Advance(QuestionHold.Window);
        await Published.WhenAsync(seeded.DeckId, 3);

        (await revisions.CurrentAsync(seeded.RoundId.ToString())).ShouldBeGreaterThan(before);
        Published.CallsFor(seeded.DeckId).ShouldBe(3);
        Translator.ReleaseCall("de", 0);
        await Published.WhenAsync(seeded.DeckId, 4);
        (await TranslationsAsync(seeded.RoundId)).Select(t => t.Language).Order().ShouldBe(["de", "en"]);
    }

    [Test]
    public async Task Ask_WhenAllStoredWithinHold_ShouldNotBumpAgainAtFiveSeconds()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "zh-Hant");
        await AskAsync(guest, seeded, ThaiText("quick"));
        await Published.WhenAsync(seeded.DeckId, 3);

        Clock.Advance(QuestionHold.Window);
        // A second question is taken after the first and publishes three more times; a stray publish from the first one's hold
        // would make it four.
        await AskAsync(guest, seeded, ThaiText("sentinel"));
        await Published.WhenAsync(seeded.DeckId, 6);

        Published.CallsFor(seeded.DeckId).ShouldBe(6);
    }

    [Test]
    public async Task Ask_WhenTranslatorIsSlow_ShouldAnswer201First()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "ko");
        Translator.Hold("ko");
        var text = ThaiText("slow");

        var response = await AskAsync(guest, seeded, text);
        await Translator.Requests.WhenAsync(requests => requests.Any(r => r.Text == text && r.To == "ko"));

        response.StatusCode.ShouldBe(HttpStatusCode.Created);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        body.GetProperty("question").GetProperty("text").GetString().ShouldBe(text);
        body.GetProperty("question").GetProperty("translation").GetString().ShouldBe("none");
        (await TranslationsAsync(seeded.RoundId)).Select(t => t.Language).ShouldNotContain("ko");
        Translator.ReleaseCall("ko", Translator.Requests.Items.Count(r => r.To == "ko") - 1);
        await Published.WhenAsync(seeded.DeckId, 3);
        (await TranslationsAsync(seeded.RoundId)).Select(t => t.Language).Order().ShouldBe(["en", "ko"]);
    }

    [Test]
    public async Task Ask_WhenOneTargetIsSlow_ShouldStoreTheOtherFirst()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "ko");
        var text = ThaiText("parallel");
        Translator.Hold("ko");

        await AskAsync(guest, seeded, text);
        await Published.WhenAsync(seeded.DeckId, 2);

        (await TranslationsAsync(seeded.RoundId)).ShouldHaveSingleItem().Language.ShouldBe("en");
        Translator.Requests.Items.Where(r => r.Text == text).Select(r => r.To).Order().ShouldBe(["en", "ko"]);
        Translator.ReleaseCall("ko", Translator.Requests.Items.Count(r => r.To == "ko") - 1);
    }

    [Test]
    public async Task Ask_WhenTwoQuestionsQueued_ShouldTakeThemInOrder()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "fr");
        Translator.Hold("fr");
        var first = ThaiText("first");
        var second = ThaiText("second");

        await AskAsync(guest, seeded, first);
        await Translator.WhenCalled("fr", 1);
        await AskAsync(guest, seeded, second);
        await Published.WhenAsync(seeded.DeckId, 3);

        // The first question's fr call is in flight, so the second isn't taken yet.
        Translator.Requests.Items.Where(r => r.Text == second).ShouldBeEmpty();
        Translator.ReleaseCall("fr", 0);
        await Translator.WhenCalled("fr", 2);
        Translator.Requests.Items.Where(r => r.Text == first || r.Text == second).Select(r => (r.Text, r.To)).Take(3)
            .ShouldBe([(first, "en"), (first, "fr"), (second, "en")], ignoreOrder: true);
        Translator.ReleaseCall("fr", 1);
        await Published.WhenAsync(seeded.DeckId, 6);
        (await TranslationsAsync(seeded.RoundId)).Select(t => (t.Position, t.Language)).Order().ShouldBe([(0, "en"), (0, "fr"), (1, "en"), (1, "fr")]);
    }

    [Test]
    public async Task Ask_WhenQuestionWithdrawnMidTranslation_ShouldStillStoreWithoutError()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "es");
        Translator.Hold("es");

        await AskAsync(guest, seeded, ThaiText("withdrawn"));
        await Translator.WhenCalled("es", 1);
        await QaRowSeed.WithdrawAsync(seeded.RoundId, 1);
        Translator.ReleaseCall("es", 0);
        await Published.WhenAsync(seeded.DeckId, 3);

        (await TranslationsAsync(seeded.RoundId)).Select(t => t.Language).Order().ShouldBe(["en", "es"]);
    }

    [Test]
    public async Task Backfill_WhenGuestSwitchesToTh_ShouldQueueOpenAndWaitingBeforeAnsweredAndHidden()
    {
        var seeded = await ArrangeAsync();
        var answered = await QaRowSeed.QuestionAsync(seeded.RoundId, "Answered one?", QuestionState.Answered);
        var hidden = await QaRowSeed.QuestionAsync(seeded.RoundId, "Hidden one?", hidden: true);
        var open = await QaRowSeed.QuestionAsync(seeded.RoundId, "Open one?");
        var waiting = await QaRowSeed.QuestionAsync(seeded.RoundId, "Waiting one?", QuestionState.Waiting);
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Already in Thai?", language: "th");
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Withdrawn one?");
        await QaRowSeed.WithdrawAsync(seeded.RoundId, 6);

        await Factory.Services.GetRequiredService<IQuestionTranslations>().BackfillAsync(seeded.DeckId, "th", CancellationToken.None);
        var texts = new[] { "Answered one?", "Hidden one?", "Open one?", "Waiting one?" };
        await Translator.Requests.WhenAsync(requests => requests.Count(r => texts.Contains(r.Text)) >= 4);

        var order = Translator.Requests.Items.Where(r => texts.Contains(r.Text)).Select(r => r.Text).ToList();
        order.ShouldBe(["Open one?", "Waiting one?", "Answered one?", "Hidden one?"]);
        Translator.Requests.Items.Where(r => texts.Contains(r.Text)).ShouldAllBe(r => r.To == "th" && r.From == "en");
        (answered.Position, hidden.Position, open.Position, waiting.Position).ShouldBe((0, 1, 2, 3));
    }

    [Test]
    public async Task Backfill_WhenTheTokenIsCancelled_ShouldThrowAndQueueNothing()
    {
        var seeded = await ArrangeAsync();
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Cancelled one?");
        using var cancelled = new CancellationTokenSource();
        await cancelled.CancelAsync();

        var backfill = Factory.Services.GetRequiredService<IQuestionTranslations>().BackfillAsync(seeded.DeckId, "th", cancelled.Token);

        await Should.ThrowAsync<OperationCanceledException>(backfill);
        Translator.Requests.Items.Where(r => r.Text == "Cancelled one?").ShouldBeEmpty();
    }

    [Test]
    public async Task Backfill_WhenRowExists_ShouldNotCallAgain()
    {
        var seeded = await ArrangeAsync();
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Done already?");
        await QaRowSeed.TranslationAsync(seeded.RoundId, 0, "th", "ทำแล้ว");
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Still to do?");

        await Factory.Services.GetRequiredService<IQuestionTranslations>().BackfillAsync(seeded.DeckId, "th", CancellationToken.None);
        await Translator.Requests.WhenAsync(requests => requests.Any(r => r.Text == "Still to do?"));

        Translator.Requests.Items.Where(r => r.Text == "Done already?").ShouldBeEmpty();
        (await TranslationsAsync(seeded.RoundId)).Count(t => t.Position == 0).ShouldBe(1);
    }

    [Test]
    public async Task Ask_WhenLanguageSwitchesWhileTranslating_ShouldKeepTheTargetsReadAtTheStart()
    {
        var seeded = await ArrangeAsync();
        await using var guest = await JoinAsync(seeded, "nl");
        Translator.Hold("nl");
        // The switch queues a backfill for id, which runs once the question's own item has ended. Holding id keeps that
        // backfill from storing a row before the test reads, so the rows read below are only the first item's.
        Translator.Hold("id");
        var text = ThaiText("switch");

        await AskAsync(guest, seeded, text);
        await Translator.WhenCalled("nl", 1);
        await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", seeded.Code, "id");
        Translator.ReleaseCall("nl", 0);
        // The backfill's id call is the first one, and it comes after the first item has stored en and nl and ended.
        await Translator.WhenCalled("id", 1);

        Translator.Requests.Items.Where(r => r.Text == text).Select(r => r.To).Order().ShouldBe(["en", "id", "nl"]);
        (await TranslationsAsync(seeded.RoundId)).Select(t => t.Language).Order().ShouldBe(["en", "nl"]);
        Translator.ReleaseCall("id", 0);
    }

    // A live deck with its Q&A round, translations on, and a room that takes questions. The speaker reads en, the deck's primary.
    private async Task<SeededQa> ArrangeAsync()
    {
        var seeded = await SeedQaAsync();
        // The hub seats a guest only in a language the deck offers, so the deck offers the ones these tests read.
        await new TranslationRowSeed(Factory.Services).SettingsAsync(seeded.DeckId, true, "en", "ja", "vi", "zh-Hant", "it", "pt", "ko", "de", "fr", "es", "nl", "id");
        Room.Set(seeded.DeckId, QaRoomRules.For(QaSettings.Default, QaSlideSwitch.On, new QaRoundState(seeded.RoundId.ToString(), 1)));
        return seeded;
    }

    // A guest on the roster, reading in the language when one is given (SetLanguage), else in the deck's primary.
    private async Task<GuestClient> JoinAsync(SeededQa seeded, string? language)
    {
        var guest = await GuestClient.ConnectAsync(Factory);
        await guest.Connection.InvokeAsync<JsonElement>("JoinAudience", seeded.Code);
        if (language != null)
        {
            await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", seeded.Code, language);
        }
        return guest;
    }

    // Asks the text, which the detector reports as Thai when it is Thai text from ThaiText.
    private Task<HttpResponseMessage> AskAsync(GuestClient guest, SeededQa seeded, string text)
    {
        if (text.StartsWith(THAI, StringComparison.Ordinal))
        {
            Detector.Set(text, "th");
        }
        return guest.AskAsync(seeded.Code, new AskRequest(text, null));
    }

    private const string THAI = "ขอถามหน่อยครับ";

    private static string ThaiText(string tag) => $"{THAI} {tag} {Guid.NewGuid():N}";

    private async Task<List<QuestionTranslation>> TranslationsAsync(Guid roundId)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<AppDbContext>().QuestionTranslations.AsNoTracking()
            .Where(t => t.RoundId == roundId).OrderBy(t => t.Position).ThenBy(t => t.Language).ToListAsync();
    }

    // The app's IQuestionPublisher here: it counts the calls per deck, so a test waits for a publish without polling.
    private sealed class CountingPublisher : IQuestionPublisher
    {
        private readonly CallCounter _counter = new();

        public int CallsFor(string deckId) => _counter.CallsFor(deckId);

        public Task WhenAsync(string deckId, int count) => _counter.WhenCalledAsync(deckId, count);

        public Task PublishAsync(string deckId)
        {
            _counter.Record(deckId);
            return Task.CompletedTask;
        }
    }
}
