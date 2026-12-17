using Agoda.IoC.Core;
using SlideWorks.Core.Polls;
using SlideWorks.WebApi.Features.Polls;
using SlideWorks.WebApi.Features.Polls.Contracts;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Features.Qa.Data;

namespace SlideWorks.WebApi.Features.Qa;

// A guest's view of the Q&A round in the reader's language, and its upvotes (Q4). Every check of a vote runs before anything is written, in this order:
// no live session for the code, or a guest not on its roster, is NoSession, so a guessed code or guest id learns nothing; no
// round (questions off) is questions_off; then the guest's 30 vote changes a minute (VoteLimiter); then stale (not the
// room's round, or not the guest's stored revision); then a pick on a withdrawn question, which is stale so a phone that hadn't re-read recovers; then the picks' rules (VoteRules). A vote that passes stores the
// guest's old picks on questions that can't take a vote now plus the asked picks on ones that can, through the batching
// writer (IRoundAnswerWriter), which checks the round and the revision again inside its commit: a vote it refuses comes back
// stale with the guest's current view. Upvotes count while questions are closed or off on the slide on screen. A vote can
// land on a question hidden or answered a moment after the guest's list was read; the guest's pick there then stays as it
// was (kept if it had one, not added if not), which Q4 allows.
[RegisterPerRequest(For = typeof(IGuestQuestions))]
public class GuestQuestions(
    GuestPollViews seats,
    IAudienceRoom rooms,
    GuestQuestionViews views,
    QaRows rows,
    VoteLimiter limiter,
    IRoundAnswerWriter writer) : IGuestQuestions
{
    // Tries at dropping a pick that was withdrawn while the vote committed; each stale write means the answer moved on.
    private const int DROP_ATTEMPTS = 4;

    public async Task<VoteResult> VoteAsync(string code, string guestId, VoteRequest request, string? language)
    {
        if (await seats.SeatAsync(code, guestId) is not { SessionId: { } sessionId } seat
            || await rooms.ForDeckAsync(seat.DeckId) is not { } room)
        {
            return new VoteResult.NoSession();
        }
        if (!Guid.TryParse(room.Round, out var roundId))
        {
            return new VoteResult.Refused(GuestQaErrors.QUESTIONS_OFF);
        }
        if (!limiter.TryAcquire(guestId))
        {
            return new VoteResult.Limited();
        }
        var answer = await views.AnswerAsync(roundId, guestId);
        if (!Guid.TryParse(request.Round, out var asked) || asked != roundId || (answer?.Revision ?? 0) != request.Revision)
        {
            return await StaleAsync(seat.DeckId, guestId, language);
        }
        var questions = await rows.QuestionsAsync(roundId);
        var withdrawn = await rows.WithdrawnPositionsAsync(roundId);
        if (request.Picks.Any(number => withdrawn.Contains(number - 1)))
        {
            return await StaleAsync(seat.DeckId, guestId, language);
        }
        if (VoteRules.Check(request.Picks, questions) is { } broken)
        {
            return new VoteResult.Invalid(broken);
        }

        var picks = VoteRules.Stored(answer?.Picks ?? [], request.Picks, questions);
        var target = new PollRoundRef(seat.DeckId, PollKind.Qa, null, null, sessionId.ToString(), roundId.ToString(), await views.OptionCountAsync(roundId));
        if (await writer.ReplaceAsync(target, guestId, picks, request.Revision) is not RoundWrite.Written written)
        {
            return await StaleAsync(seat.DeckId, guestId, language);
        }
        // Re-check after the commit, with no lock on the vote path (votes are the hot path). A withdrawal sets WithdrawnAt, commits,
        // and only then takes its one-time snapshot of the voters holding the pick. Either this vote committed before that snapshot,
        // and the withdrawal drops the pick, or it committed after, so WithdrawnAt was already committed and this read sees it and
        // drops the pick here. QuestionWithdrawal's header points back to this.
        if (await DropWithdrawnAsync(target, roundId, guestId, written) is not null)
        {
            return await StaleAsync(seat.DeckId, guestId, language);
        }
        return new VoteResult.Voted([.. written.Picks.Select(position => position + 1)], written.Revision);
    }

    // Null when the stored picks hold no withdrawn question. Otherwise the picks are written again without them (a stale write
    // re-reads the answer and tries again, at most DROP_ATTEMPTS times) and the result is non-null: the vote answers stale.
    private async Task<RoundWrite?> DropWithdrawnAsync(PollRoundRef target, Guid roundId, string guestId, RoundWrite.Written written)
    {
        IReadOnlyList<int> stored = written.Picks;
        var revision = written.Revision;
        RoundWrite? dropped = null;
        for (var attempt = 0; attempt < DROP_ATTEMPTS; attempt++)
        {
            var withdrawn = await rows.WithdrawnPositionsAsync(roundId);
            if (!stored.Any(withdrawn.Contains))
            {
                return dropped;
            }
            dropped = await writer.ReplaceAsync(target, guestId, [.. stored.Where(position => !withdrawn.Contains(position))], revision);
            if (dropped is RoundWrite.Written next)
            {
                stored = next.Picks;
                revision = next.Revision;
            }
            else if (dropped is RoundWrite.Stale && await views.AnswerAsync(roundId, guestId) is { } current)
            {
                stored = current.Picks;
                revision = current.Revision;
            }
            else
            {
                return dropped;
            }
        }
        return dropped;
    }

    public async Task<GuestQuestionsView?> ViewAsync(string code, string guestId, string? language)
        => await seats.SeatAsync(code, guestId) is { SessionId: not null } seat ? await views.ViewAsync(seat.DeckId, guestId, language) : null;

    // The guest's view now, for a stale vote; NoSession when the session ended meanwhile.
    private async Task<VoteResult> StaleAsync(string deckId, string guestId, string? language)
        => await views.ViewAsync(deckId, guestId, language) is { } current ? new VoteResult.Stale(current) : new VoteResult.NoSession();
}
