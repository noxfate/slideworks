using SlideWorks.WebApi.Tests.Support.Storage;
using System.Data.Common;
using System.Runtime.CompilerServices;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.Core.Polls;
using SlideWorks.Core.Qa;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Polls.Data;
using SlideWorks.WebApi.Features.Qa.Data;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Qa;

// SW-9's rows (Q2) and their seeds: the database refuses what the contract forbids (a second question on screen in a
// round, a question on screen that isn't open and shown, a name over 30 characters, a stored enum name that doesn't
// exist), QaSeed gives a round even with IQaRounds faked, QaRowSeed writes a question at its option's position, and QaRows
// reads the rows back with the defaults for a deck or slide that has none. Each test seeds a deck of its own, since the
// app is shared by the fixture.
[TestFixture]
public class QaDataTests : QaTestFixture
{
    protected override void ConfigureQaServices(IServiceCollection services) => FakeQaRounds.AddTo(services);

    [Test]
    public async Task Question_WhenSecondOnScreenInARound_ShouldBeRefusedByIndex()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(seeded.RoundId, "How do you split a big change?", onScreen: true);

        var refused = await Should.ThrowAsync<DbUpdateException>(() => QaRowSeed.QuestionAsync(seeded.RoundId, "What do you ship first?", onScreen: true));

        refused.InnerException.ShouldBeRefusedBy("UNIQUE constraint failed: Questions.RoundId", DbRefusal.Unique("IX_Questions_RoundId_OnScreen"));
    }

    [Test]
    public async Task Question_WhenSecondInARoundIsOffScreen_ShouldBeWritten()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(seeded.RoundId, "How do you split a big change?", onScreen: true);

        await QaRowSeed.QuestionAsync(seeded.RoundId, "What do you ship first?");

        (await RowsAsync(rows => rows.QuestionsAsync(seeded.RoundId))).Select(q => q.OnScreen).ShouldBe([true, false]);
    }

    [TestCase(QuestionState.Waiting, false)]
    [TestCase(QuestionState.Answered, false)]
    [TestCase(QuestionState.Open, true)]
    public async Task Question_WhenOnScreenButNotOpenAndShown_ShouldBeRefused(QuestionState state, bool hidden)
    {
        var seeded = await SeedQaAsync();

        var refused = await Should.ThrowAsync<DbUpdateException>(() => QaRowSeed.QuestionAsync(seeded.RoundId, "Why?", state, hidden, onScreen: true));

        refused.InnerException.ShouldBeRefusedBy("CK_Questions_OnScreen", DbRefusal.Check("CK_Questions_OnScreen"));
    }

    [Test]
    public async Task Question_WhenStateIsUnknown_ShouldBeRefused()
    {
        var seeded = await SeedQaAsync();
        var option = await Rows.OptionAsync(seeded.RoundId, "Why?");

        var refused = await Should.ThrowAsync<DbException>(() => QaRowSeed.SqlAsync($"""
            INSERT INTO "Questions" ("RoundId", "Position", "GuestId", "Language", "State", "OnScreen", "AskedAt")
            VALUES ({QaRowSeed.SqlGuid(seeded.RoundId)}, {option.Position}, 'g', 'en', 'Bogus', {false}, {Clock.GetUtcNow()})
            """));

        refused.ShouldBeRefusedBy("CK_Questions_State", DbRefusal.Check("CK_Questions_State"));
    }

    [TestCase("Bogus", "AnySlide", "CK_QaSettingsRows_Questions")]
    [TestCase("Open", "Nowhere", "CK_QaSettingsRows_ShowOn")]
    public async Task QaSettingsRow_WhenAValueIsUnknown_ShouldBeRefused(string questions, string showOn, string check)
    {
        var seeded = await SeedQaAsync();

        var refused = await Should.ThrowAsync<DbException>(() => QaRowSeed.SqlAsync($"""
            INSERT INTO "QaSettingsRows" ("DeckId", "Questions", "Review", "Names", "Reactions", "ShowOn")
            VALUES ({seeded.DeckId}, {questions}, {false}, {true}, {true}, {showOn})
            """));

        refused.ShouldBeRefusedBy(check, DbRefusal.Check(check));
    }

    [Test]
    public async Task ReactionTotal_WhenEmojiIsUnknown_ShouldBeRefused()
    {
        var seeded = await SeedQaAsync();

        var refused = await Should.ThrowAsync<DbException>(() => QaRowSeed.SqlAsync($"""
            INSERT INTO "ReactionTotals" ("SessionId", "SlideId", "Emoji", "Count")
            VALUES ({QaRowSeed.SqlGuid(seeded.SessionId)}, {QaRowSeed.SqlGuid(seeded.QuoteSlideId)}, 'Poop', 1)
            """));

        refused.ShouldBeRefusedBy("CK_ReactionTotals_Emoji", DbRefusal.Check("CK_ReactionTotals_Emoji"));
    }

    [Test]
    public async Task Question_WhenNameIs31Characters_ShouldBeRefused()
    {
        var seeded = await SeedQaAsync();

        var refused = await Should.ThrowAsync<DbUpdateException>(() => QaRowSeed.QuestionAsync(seeded.RoundId, "Why?", name: new string('n', 31)));

        refused.InnerException.ShouldBeRefusedBy("CK_Questions_Name_Length", "value too long for type character varying(30)");
    }

    [Test]
    public async Task Question_WhenNameIs30Characters_ShouldBeWritten()
    {
        var seeded = await SeedQaAsync();

        var question = await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?", name: new string('n', 30));

        (await RowsAsync(rows => rows.QuestionAsync(seeded.RoundId, question.Position + 1)))!.Name.ShouldBe(new string('n', 30));
    }

    [Test]
    public async Task Question_WhenSeededWithALanguage_ShouldStoreIt()
    {
        var seeded = await SeedQaAsync();

        var question = await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?", language: "th");

        (await RowsAsync(rows => rows.QuestionAsync(seeded.RoundId, question.Position + 1)))!.Language.ShouldBe("th");
    }

    [Test]
    public async Task Question_WhenYue_ShouldStayYue()
    {
        var seeded = await SeedQaAsync();

        var question = await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?", language: "yue");

        (await RowsAsync(rows => rows.QuestionAsync(seeded.RoundId, question.Position + 1)))!.Language.ShouldBe("yue");
    }

    [Test]
    public async Task Question_WhenWithdrawn_ShouldKeepTheRow()
    {
        var seeded = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?");

        await QaRowSeed.WithdrawAsync(seeded.RoundId, question.Position + 1);

        await using var scope = Factory.Services.CreateAsyncScope();
        var kept = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Questions.AsNoTracking()
            .SingleAsync(q => q.RoundId == seeded.RoundId && q.Position == question.Position);
        kept.WithdrawnAt.ShouldBe(Clock.GetUtcNow());
    }

    [Test]
    public async Task QuestionsAsync_WhenOneIsWithdrawn_ShouldLeaveItOut()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(seeded.RoundId, "How do you split a big change?");
        await QaRowSeed.QuestionAsync(seeded.RoundId, "What do you ship first?");
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Who reviews it?");

        await QaRowSeed.WithdrawAsync(seeded.RoundId, 2);

        (await RowsAsync(rows => rows.QuestionsAsync(seeded.RoundId))).Select(q => q.Position).ShouldBe([0, 2]);
        (await RowsAsync(rows => rows.QuestionAsync(seeded.RoundId, 2))).ShouldBeNull();
        (await RowsAsync(rows => rows.QuestionAsync(seeded.RoundId, 3)))!.Position.ShouldBe(2);
    }

    [Test]
    public async Task WithdrawnPositionsAsync_WhenOneIsWithdrawn_ShouldListOnlyIt()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(seeded.RoundId, "How do you split a big change?");
        await QaRowSeed.QuestionAsync(seeded.RoundId, "What do you ship first?");
        await QaRowSeed.WithdrawAsync(seeded.RoundId, 2);

        var withdrawn = await RowsAsync(rows => rows.WithdrawnPositionsAsync(seeded.RoundId));

        withdrawn.ShouldBe([1]);
    }

    [Test]
    public async Task TranslationsAsync_WhenTwoLanguagesStored_ShouldReturnBoth()
    {
        var seeded = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?", language: "th");
        await QaRowSeed.TranslationAsync(seeded.RoundId, question.Position, "ja", "なぜ？", modelId: "model-a", ms: 420);
        await QaRowSeed.TranslationAsync(seeded.RoundId, question.Position, "en", null, QuestionTranslationOutcome.Failed);

        var stored = await RowsAsync(rows => rows.TranslationsAsync(seeded.RoundId));

        stored.Select(t => (t.Language, t.Text, t.Outcome, t.ModelId, t.Ms)).ShouldBe(
        [
            ("en", null, QuestionTranslationOutcome.Failed, null, null),
            ("ja", "なぜ？", QuestionTranslationOutcome.Translated, "model-a", 420),
        ]);
        stored.ShouldAllBe(t => t.CreatedAt == Clock.GetUtcNow());
    }

    [Test]
    public async Task QuestionTranslation_WhenSecondForSameLanguage_ShouldBeRefusedByKey()
    {
        var seeded = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?");
        await QaRowSeed.TranslationAsync(seeded.RoundId, question.Position, "ja", "なぜ？");

        var refused = await Should.ThrowAsync<DbUpdateException>(() => QaRowSeed.TranslationAsync(seeded.RoundId, question.Position, "ja", "どうして？"));

        refused.InnerException.ShouldBeRefusedBy("UNIQUE constraint failed: QuestionTranslations.RoundId", DbRefusal.Unique("PK_QuestionTranslations"));
    }

    [Test]
    public async Task QuestionTranslation_WhenQuestionMissing_ShouldBeRefusedByForeignKey()
    {
        var seeded = await SeedQaAsync();

        var refused = await Should.ThrowAsync<DbUpdateException>(() => QaRowSeed.TranslationAsync(seeded.RoundId, 7, "ja", "なぜ？"));

        refused.InnerException.ShouldBeRefusedBy("FOREIGN KEY constraint failed", "violates foreign key constraint \"FK_QuestionTranslations_Questions_RoundId_Position\"");
    }

    [Test]
    public async Task QuestionTranslation_WhenOutcomeUnknown_ShouldBeRefused()
    {
        var seeded = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?");

        var refused = await Should.ThrowAsync<DbException>(() => QaRowSeed.SqlAsync($"""
            INSERT INTO "QuestionTranslations" ("RoundId", "Position", "Language", "Text", "Outcome", "CreatedAt")
            VALUES ({QaRowSeed.SqlGuid(seeded.RoundId)}, {question.Position}, 'ja', 'x', 'Bogus', {Clock.GetUtcNow()})
            """));

        refused.ShouldBeRefusedBy("CK_QuestionTranslations_Outcome", DbRefusal.Check("CK_QuestionTranslations_Outcome"));
    }

    [TestCase(QuestionTranslationOutcome.Translated, null)]
    [TestCase(QuestionTranslationOutcome.Failed, "text")]
    public async Task QuestionTranslation_WhenTextDoesNotMatchOutcome_ShouldBeRefused(QuestionTranslationOutcome outcome, string? text)
    {
        var seeded = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?");

        var refused = await Should.ThrowAsync<DbUpdateException>(() => QaRowSeed.TranslationAsync(seeded.RoundId, question.Position, "ja", text, outcome));

        refused.InnerException.ShouldBeRefusedBy("CK_QuestionTranslations_Text", DbRefusal.Check("CK_QuestionTranslations_Text"));
    }

    [Test]
    public async Task QuestionTranslation_WhenTranslatedWithoutText_ShouldBeRefused()
    {
        var seeded = await SeedQaAsync();
        var question = await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?");

        var refused = await Should.ThrowAsync<DbException>(() => QaRowSeed.SqlAsync($"""
            INSERT INTO "QuestionTranslations" ("RoundId", "Position", "Language", "Outcome", "CreatedAt")
            VALUES ({QaRowSeed.SqlGuid(seeded.RoundId)}, {question.Position}, 'ja', 'Translated', {Clock.GetUtcNow()})
            """));

        refused.ShouldBeRefusedBy("CK_QuestionTranslations_Text", DbRefusal.Check("CK_QuestionTranslations_Text"));
    }

    [Test]
    public async Task BackfillLanguageSql_WhenDeckPrimaryIsThai_ShouldSetThaiOnItsQuestions()
    {
        var seeded = await SeedQaAsync();
        await new TranslationRowSeed(Factory.Services).SettingsAsync(seeded.DeckId, true, "th", "ja");
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?");
        await QaRowSeed.QuestionAsync(seeded.RoundId, "How?", language: "yue");

        await QaRowSeed.SqlAsync(FormattableStringFactory.Create(SlideWorks.WebApi.Migrations.Sw944QuestionLanguages.BackfillLanguageSql));

        (await RowsAsync(rows => rows.QuestionsAsync(seeded.RoundId))).Select(q => q.Language).ShouldBe(["th", "th"]);
    }

    [Test]
    public async Task BackfillLanguageSql_WhenDeckHasNoSettings_ShouldKeepTheLanguage()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(seeded.RoundId, "Why?", language: "de");

        await QaRowSeed.SqlAsync(FormattableStringFactory.Create(SlideWorks.WebApi.Migrations.Sw944QuestionLanguages.BackfillLanguageSql));

        (await RowsAsync(rows => rows.QuestionsAsync(seeded.RoundId))).Select(q => q.Language).ShouldBe(["de"]);
    }

    [Test]
    public async Task CreateAsync_WhenRoundsAreFaked_ShouldStillReturnARound()
    {
        var seeded = await SeedQaAsync();

        await using var scope = Factory.Services.CreateAsyncScope();
        var round = await scope.ServiceProvider.GetRequiredService<PollRows>().OpenQaRoundAsync(seeded.SessionId);
        round.ShouldNotBeNull();
        round.Id.ShouldBe(seeded.RoundId);
        round.Kind.ShouldBe(PollKind.Qa);
        round.SlideId.ShouldBeNull();
        round.OpenedAt.ShouldNotBeNull();
        var poll = await scope.ServiceProvider.GetRequiredService<PollRows>().QaPollAsync(seeded.DeckId);
        poll.ShouldNotBeNull();
        round.PollId.ShouldBe(poll.Id);
        poll.ToSettings().ShouldBe(new PollSettings(PollPick.Any, null, PollResults.Live, null, PollOpens.Manual, PollPrivacy.Private));
        seeded.Code.ShouldNotBeNullOrEmpty();
        (seeded.QuoteSlide, seeded.QaSlide).ShouldBe((1, 2));
        (await Presentations.GetAsync(seeded.DeckId))!.Slide.ShouldBe(seeded.QuoteSlide);
    }

    [Test]
    public async Task QuestionAsync_WhenSeeded_ShouldWriteTheOptionAndTheQuestionAtOnePosition()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(seeded.RoundId, "How do you split a big change?");

        var second = await QaRowSeed.QuestionAsync(
            seeded.RoundId, "What do you ship first?", QuestionState.Answered, hidden: true, guestId: "guest-b", name: "Ana");

        second.Position.ShouldBe(1);
        var read = await RowsAsync(rows => rows.QuestionAsync(seeded.RoundId, 2));
        read.ShouldNotBeNull();
        read.Position.ShouldBe(1);
        read.GuestId.ShouldBe("guest-b");
        read.Name.ShouldBe("Ana");
        read.State.ShouldBe(QuestionState.Answered);
        read.HiddenAt.ShouldBe(Clock.GetUtcNow());
        read.AnsweredAt.ShouldBe(Clock.GetUtcNow());
        await using var scope = Factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var option = await db.PollOptions.AsNoTracking().SingleAsync(o => o.RoundId == seeded.RoundId && o.Position == 1);
        option.Text.ShouldBe("What do you ship first?");
    }

    [Test]
    public async Task VoteAsync_WhenSeeded_ShouldStoreTheNumbersAsPositions()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.QuestionAsync(seeded.RoundId, "How do you split a big change?");
        await QaRowSeed.QuestionAsync(seeded.RoundId, "What do you ship first?");

        var answer = await QaRowSeed.VoteAsync(seeded.RoundId, "guest-c", 2, 1);

        answer.Picks.ShouldBe([0, 1]);
        answer.Revision.ShouldBe(1);
    }

    [Test]
    public async Task SettingsAsync_WhenDeckHasNoRow_ShouldGiveTheDefaults()
    {
        var seeded = await SeedQaAsync();

        var settings = await RowsAsync(rows => rows.SettingsAsync(seeded.DeckId));

        settings.ShouldBe(QaSettings.Default);
    }

    [Test]
    public async Task SettingsAsync_WhenSeededTwice_ShouldGiveTheLast()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.SettingsAsync(seeded.DeckId, QaSettings.Default with { Review = true });
        var last = new QaSettings(QaQuestions.Closed, false, false, false, QaShowOn.QaSlide);

        await QaRowSeed.SettingsAsync(seeded.DeckId, last);

        (await RowsAsync(rows => rows.SettingsAsync(seeded.DeckId))).ShouldBe(last);
    }

    [Test]
    public async Task SwitchesAsync_WhenOneSlideHasSomethingOff_ShouldListOnlyItByNumber()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.SwitchAsync(seeded.QaSlideId, new QaSlideSwitch(true, false));
        await QaRowSeed.SwitchAsync(seeded.QuoteSlideId, new QaSlideSwitch(false, true));

        await QaRowSeed.SwitchAsync(seeded.QuoteSlideId, QaSlideSwitch.On);

        var switches = await RowsAsync(rows => rows.SwitchesAsync(seeded.DeckId));
        switches.Keys.ShouldBe([seeded.QaSlide]);
        switches[seeded.QaSlide].ShouldBe(new QaSlideSwitch(true, false));
        (await RowsAsync(rows => rows.SwitchAsync(seeded.QuoteSlideId))).ShouldBe(QaSlideSwitch.On);
    }

    [Test]
    public async Task ReactionAsync_WhenSeededTwice_ShouldAddToOneTotal()
    {
        var seeded = await SeedQaAsync();
        await QaRowSeed.ReactionAsync(seeded.SessionId, seeded.QuoteSlideId, ReactionEmoji.Heart, 3);

        var total = await QaRowSeed.ReactionAsync(seeded.SessionId, seeded.QuoteSlideId, ReactionEmoji.Heart, 2);

        total.Count.ShouldBe(5);
    }

    private async Task<T> RowsAsync<T>(Func<QaRows, Task<T>> read)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        return await read(scope.ServiceProvider.GetRequiredService<QaRows>());
    }
}
