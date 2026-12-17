using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.Core.Polls;
using SlideWorks.Core.Qa;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Polls;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Features.Qa.Data;
using SlideWorks.WebApi.Realtime;
using SlideWorks.WebApi.Realtime.LiveState;
using SlideWorks.WebApi.Realtime.Presenting;

namespace SlideWorks.WebApi.Features.Qa;

// The presenter's view of a deck's Q&A (Q6), read from the rows of the deck's live audience session. Not live: Live false,
// no round, no here, no questions, zero counts and zero reactions, with the settings and the switched-off slides. Live: every
// question of the session's open Q&A round in number order, its text from the round's PollOption rows and its votes from
// IPollTallies (sized by the round's option count, so a question added since the last vote reads zero); Here from SW-4's
// presentation state (null when the registry holds none for the deck) and that slide's switch; the session's reaction
// totals from IReactions. Questions off reads as no open round (D3): round null, no questions, zero counts and nothing on
// screen; the round and its questions stay stored and come back when questions leave off. Seq comes from the qa ILiveSeq scope and is taken
// before any read, so a view stamped later never holds older rows. Each question reads in the speaker's language (D2): the
// original with FromLanguage null when asked in it, else the stored translation, or the original marked Failed or Pending;
// a question inside its hold with no row yet is left out, and so out of the counts (D4). SpeakerLanguage is on both views. The questions are read before their options: a question
// and its option commit together, so every question read has its option, and a question asked between the two reads only
// adds an option nobody lists. Per request, because it uses the database.
[RegisterPerRequest]
public class QaReader(
    AppDbContext db,
    QaRows rows,
    IAudienceSessions sessions,
    IPresentations presentations,
    IQaSettings settings,
    IPollTallies tallies,
    IReactions reactions,
    ILiveSeq seq,
    ISpeakerLanguage speakerLanguage,
    TimeProvider clock)
{
    public async Task<QaControlView> ControlAsync(string deckId)
    {
        var stamp = await seq.NextAsync(LiveScopes.QA);
        var current = await settings.GetAsync(deckId);
        var slides = (await rows.SwitchesAsync(deckId))
            .OrderBy(s => s.Key)
            .Select(s => new QaSlideView(s.Key, s.Value.Questions, s.Value.Reactions))
            .ToList();
        var language = await speakerLanguage.ForDeckAsync(deckId, CancellationToken.None);
        if (await LiveSessionAsync(deckId) is not { } session)
        {
            return new QaControlView(stamp, false, null, current, null, slides, new QaCounts(0, 0, 0, 0), null, [], ReactionCounts.Zero, language);
        }
        var round = current.Questions == QaQuestions.Off ? null : await OpenRoundAsync(session);
        var questions = round is { } id ? await QuestionsAsync(id, language) : [];
        return new QaControlView(
            stamp,
            true,
            round?.ToString(),
            current,
            await HereAsync(deckId),
            slides,
            CountsOf(questions),
            questions.SingleOrDefault(q => q.OnScreen)?.Number,
            questions,
            await reactions.TotalsAsync(session),
            language);
    }

    // The deck's live audience session, or null when it isn't live. The phase rule is IAudienceSessions'.
    public async Task<Guid?> LiveSessionAsync(string deckId)
        => await sessions.ForDeckAsync(deckId) is { Phase: AudiencePhase.Live, SessionId: { } id } ? Guid.Parse(id) : null;

    // The session's open Q&A round as the presenter acts on it: null when the deck's questions are off, or when the session
    // has no open Q&A round (questions were off at Go live).
    public async Task<Guid?> ActiveRoundAsync(string deckId, Guid sessionId)
        => (await settings.GetAsync(deckId)).Questions == QaQuestions.Off ? null : await OpenRoundAsync(sessionId);

    // The session's open Q&A round, or null when it has none (questions were off at Go live).
    public async Task<Guid?> OpenRoundAsync(Guid sessionId)
        => await db.PollRounds.AsNoTracking()
            .Where(r => r.SessionId == sessionId && r.Kind == PollKind.Qa && r.ClosedAt == null)
            .Select(r => (Guid?)r.Id)
            .SingleOrDefaultAsync();

    // Each question as the speaker reads it (D2, D4, D5). Asked in the speaker's language: the original, None. Otherwise the
    // speaker's stored translation (Translated), or the original marked Failed for a stored failure. With no row yet a
    // question inside its hold is left out, here and so in the counts; after the hold it shows the original as Pending.
    // Translations are read after the questions, so a question read always has any row stored before it.
    private async Task<IReadOnlyList<QaQuestion>> QuestionsAsync(Guid roundId, string speaker)
    {
        var questions = await rows.QuestionsAsync(roundId);
        var stored = (await rows.TranslationsAsync(roundId))
            .Where(t => t.Language == speaker)
            .ToDictionary(t => t.Position);
        var texts = await db.PollOptions.AsNoTracking()
            .Where(o => o.RoundId == roundId)
            .ToDictionaryAsync(o => o.Position, o => o.Text);
        var tally = await tallies.ReadAsync(roundId.ToString(), texts.Count);
        var now = clock.GetUtcNow();
        var shown = new List<QaQuestion>();
        foreach (var q in questions)
        {
            var (text, from, translation) = ReadingOf(q, texts[q.Position], speaker, stored.GetValueOrDefault(q.Position), now);
            if (translation == null)
            {
                continue;
            }
            shown.Add(new QaQuestion(
                q.Position + 1,
                text,
                q.Name,
                QuestionAge.Label(q.AskedAt, now),
                q.State,
                q.HiddenAt != null,
                q.OnScreen,
                tally.Counts[q.Position],
                from,
                translation.Value));
        }
        return shown;
    }

    // The text, the language it was asked in (null in the speaker's own) and how it reads; the state is null while held.
    private static (string Text, string? From, QuestionTranslationState? State) ReadingOf(Question q, string original, string speaker, QuestionTranslation? row, DateTimeOffset now)
    {
        if (q.Language == speaker)
        {
            return (original, null, QuestionTranslationState.None);
        }
        return row switch
        {
            { Outcome: QuestionTranslationOutcome.Translated, Text: { } text } => (text, q.Language, QuestionTranslationState.Translated),
            { } => (original, q.Language, QuestionTranslationState.Failed),
            null when QuestionHold.IsHeld(q.AskedAt, now) => (original, q.Language, null),
            null => (original, q.Language, QuestionTranslationState.Pending),
        };
    }

    // The presenter's slide and its switch. A position past the end of the deck (slides removed while live) is the last
    // slide, as the audience feed shows it. Null when SW-4's registry holds no state for the deck or the deck has no slides.
    private async Task<QaSlideView?> HereAsync(string deckId)
    {
        if (await presentations.GetAsync(deckId) is not { } presentation)
        {
            return null;
        }
        var ids = await db.Slides.AsNoTracking()
            .Where(s => s.DeckId == deckId && s.DeletedAt == null)
            .OrderBy(s => s.Position)
            .Select(s => s.Id)
            .ToListAsync();
        if (ids.Count == 0)
        {
            return null;
        }
        var slide = Math.Clamp(presentation.Slide, 1, ids.Count);
        var slideSwitch = await rows.SwitchAsync(ids[slide - 1]);
        return new QaSlideView(slide, slideSwitch.Questions, slideSwitch.Reactions);
    }

    // A hidden question counts only as hidden; every other one by its state.
    private static QaCounts CountsOf(IReadOnlyList<QaQuestion> questions)
    {
        var shown = questions.Where(q => !q.Hidden).ToList();
        return new QaCounts(
            shown.Count(q => q.State == QuestionState.Open),
            shown.Count(q => q.State == QuestionState.Waiting),
            shown.Count(q => q.State == QuestionState.Answered),
            questions.Count - shown.Count);
    }
}
