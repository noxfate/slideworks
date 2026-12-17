using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.Core.Qa;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Polls;
using SlideWorks.WebApi.Features.Polls.Data;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Features.Qa.Data;

namespace SlideWorks.WebApi.Features.Qa;

// What one guest's phone gets for the Q&A round (Q4, guest-questions.json): the room from IAudienceRoom, whose round is the
// open Q&A round; every open and answered question that isn't hidden, plus this guest's own in any state (its status from
// QuestionStatuses, so hidden wins); each question's votes from IPollTallies, sized by the round's PollOption rows; and the
// guest's own upvotes from its answer row. Each question reads in the reader's language (D1, D4, D29): the original when it
// was asked in it, else the stored translation (with Original for Show original), or the original marked Failed for a stored
// failure. With no row yet, another guest's question inside its hold is left out, and after the hold shows the original as
// Pending; the asker's own question is never held. SentAs, how the speaker reads the asker's own question, is only on that
// question and only when it was asked in another language. Another guest's hidden or waiting question is left out here,
// never in the client, and nothing says which guest asked or upvoted but Yours and SentAs on the guest's own question.
// Translations are read after the questions, so a question read always has any row stored before it. Every read is
// untracked, so a view built after a refused vote sees the rows as they are now.
[RegisterPerRequest]
public class GuestQuestionViews(AppDbContext db, QaRows rows, IAudienceRoom rooms, IPollTallies tallies, ISpeakerLanguage speakerLanguage, IQuestionLanguageEvents languageEvents, TimeProvider clock)
{
    private static readonly MyVotes _noVotes = new([], 0);

    // The view of the deck's live session for this guest, or null when the deck has no room (it isn't live). With no round
    // (questions off) it has the room and no questions.
    public async Task<GuestQuestionsView?> ViewAsync(string deckId, string guestId, string? language)
    {
        if (await rooms.ForDeckAsync(deckId) is not { } room)
        {
            return null;
        }
        var speaker = await speakerLanguage.ForDeckAsync(deckId, CancellationToken.None);
        if (!Guid.TryParse(room.Round, out var roundId))
        {
            return new GuestQuestionsView(room, [], _noVotes, speaker);
        }
        // The questions first, then their options: a question is committed with its option, so every question read has its
        // text, and the tally is sized by options read after the questions, so a question asked meanwhile can't fall outside it.
        var reader = language ?? await rows.PrimaryLanguageAsync(deckId);
        var stored = await rows.QuestionsAsync(roundId);
        var translations = (await rows.TranslationsAsync(roundId))
            .Where(t => t.Language == reader || t.Language == speaker)
            .ToDictionary(t => (t.Position, t.Language));
        var texts = await db.PollOptions.AsNoTracking()
            .Where(o => o.RoundId == roundId)
            .ToDictionaryAsync(o => o.Position, o => o.Text);
        var tally = await tallies.ReadAsync(roundId.ToString(), texts.Count);
        var now = clock.GetUtcNow();
        var questions = new List<GuestQuestion>();
        var missingAfterHold = false;
        foreach (var q in stored.Where(q => q.GuestId == guestId || (q.HiddenAt is null && q.State != QuestionState.Waiting)))
        {
            var yours = q.GuestId == guestId;
            var original = texts[q.Position];
            var row = translations.GetValueOrDefault((q.Position, reader));
            var missing = q.Language != reader && row is null;
            var held = missing && QuestionHold.IsHeld(q.AskedAt, now);
            if (held && !yours)
            {
                continue;
            }
            missingAfterHold |= missing && !held;
            var (text, state, shownOriginal) = ReadingOf(q, original, reader, row);
            questions.Add(new GuestQuestion(
                q.Position + 1,
                text,
                q.Name,
                AgeMinutes(q.AskedAt, now),
                QuestionStatuses.Of(q.State, q.HiddenAt is not null),
                tally.Counts[q.Position],
                q.OnScreen,
                yours,
                state,
                shownOriginal,
                yours && q.Language != speaker ? SentAsOf(translations.GetValueOrDefault((q.Position, speaker)), speaker) : null));
        }
        if (missingAfterHold)
        {
            await languageEvents.ReaderLanguageAsync(deckId, reader, CancellationToken.None);
        }
        return new GuestQuestionsView(room, questions, MineOf(await AnswerAsync(roundId, guestId)), speaker);
    }

    private static (string Text, QuestionTranslationState State, QuestionOriginal? Original) ReadingOf(Question q, string original, string reader, QuestionTranslation? row)
    {
        if (q.Language == reader)
        {
            return (original, QuestionTranslationState.None, null);
        }
        return row switch
        {
            { Outcome: QuestionTranslationOutcome.Translated, Text: { } text } => (text, QuestionTranslationState.Translated, new QuestionOriginal(original, q.Language)),
            { } => (original, QuestionTranslationState.Failed, null),
            null => (original, QuestionTranslationState.Pending, null),
        };
    }

    private static QuestionSentAs SentAsOf(QuestionTranslation? row, string speaker)
        => row switch
        {
            { Outcome: QuestionTranslationOutcome.Translated, Text: { } text } => new QuestionSentAs(text, speaker, SentAsState.Translated),
            { } => new QuestionSentAs(null, speaker, SentAsState.Failed),
            null => new QuestionSentAs(null, speaker, SentAsState.Pending),
        };

    // Whole minutes since the question was asked, never below zero (a time ahead of now is clock skew).
    public static int AgeMinutes(DateTimeOffset askedAt, DateTimeOffset now) => (int)Math.Max(0, (now - askedAt).TotalMinutes);

    // The guest's stored answer in the round (its upvotes as positions), or null before its first vote.
    public Task<PollAnswer?> AnswerAsync(Guid roundId, string guestId)
        => db.PollAnswers.AsNoTracking().SingleOrDefaultAsync(a => a.RoundId == roundId && a.GuestId == guestId);

    // How many options (questions) the round has, which sizes its tally.
    public Task<int> OptionCountAsync(Guid roundId) => db.PollOptions.AsNoTracking().CountAsync(o => o.RoundId == roundId);

    private static MyVotes MineOf(PollAnswer? answer)
        => answer is null ? _noVotes : new MyVotes([.. answer.Picks.Select(position => position + 1)], answer.Revision);
}
