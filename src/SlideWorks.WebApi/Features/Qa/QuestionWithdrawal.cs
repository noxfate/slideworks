using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.Core.Polls;
using SlideWorks.Core.Qa;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Join;
using SlideWorks.WebApi.Features.Polls;
using SlideWorks.WebApi.Features.Polls.Contracts;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Database;
using SlideWorks.WebApi.Realtime;

namespace SlideWorks.WebApi.Features.Qa;

// A guest taking their own question back (Q5, D7). Every check runs before anything is written, in this order: no live session
// for the code, or a guest not on its roster, is NotFound(no_session); no open Q&A round (questions off) is
// NotFound(no_question). Then one transaction under QuestionModeration.RoundLock, the lock the presenter's Show and Answer
// take, so a Withdraw and a Show on the same question serialise and exactly one wins. After the lock the open round is read
// again, since a close that held it has committed: not the same round is no_question. Then the question at the number: missing,
// another guest's or already withdrawn is NotFound(no_question), one body for all three so a guess learns nothing; answered is
// Conflict(answered); on screen is Conflict(on_screen). Waiting and hidden questions can be withdrawn. Otherwise WithdrawnAt
// is set from the clock and committed.
//
// After the commit, never inside it, the question's upvotes are dropped: each guest answer of the round that holds the
// question's position is rewritten through IRoundAnswerWriter without it (the asker's own upvote included). A stale write
// reads the answer again and retries a few times; after that it is logged and left, since every view and count already leaves
// a withdrawn question out. A closed round ends the drop. A vote in flight that commits after this snapshot is dropped by the vote
// itself: GuestQuestions.VoteAsync re-reads the withdrawn positions after its commit, and WithdrawnAt is committed before the snapshot. Then the list revision moves and the publisher runs; a failed publish
// is logged and the withdrawal stands. Only the upvotes are rolled back: the question's translations stay. No activity entry (a
// guest action) and no log line carries the text or a guest id.
//
// Per request.
[RegisterPerRequest(For = typeof(IQuestionWithdrawal))]
public class QuestionWithdrawal(
    AppDbContext db,
    IAudienceSessions sessions,
    QaReader reader,
    QaRevisions revisions,
    IRoundAnswerWriter writer,
    IQuestionPublisher publisher,
    TimeProvider clock,
    ILogger<QuestionWithdrawal> log) : IQuestionWithdrawal
{
    // Each stale write means the voter's answer moved on; the next attempt reads it again.
    private const int DROP_ATTEMPTS = 4;

    public async Task WithdrawAsync(string code, string guestId, int number)
    {
        var (deckId, session) = await SessionAsync(code, guestId) ?? throw new NotFoundException(GuestViews.NO_SESSION);
        var round = await reader.ActiveRoundAsync(deckId, session) ?? throw new NotFoundException(GuestQaErrors.NO_QUESTION);
        await using (var transaction = await db.Database.BeginTransactionAsync())
        {
            await db.LockAsync(QuestionModeration.RoundLock(round));
            // Invariant: only the open round takes a withdrawal. A close that held this lock has committed.
            if (await reader.ActiveRoundAsync(deckId, session) != round)
            {
                throw new NotFoundException(GuestQaErrors.NO_QUESTION);
            }
            var question = await db.Questions.SingleOrDefaultAsync(q => q.RoundId == round && q.Position == number - 1 && q.GuestId == guestId && q.WithdrawnAt == null)
                ?? throw new NotFoundException(GuestQaErrors.NO_QUESTION);
            if (question.State == QuestionState.Answered)
            {
                throw new ConflictException(GuestQaErrors.ANSWERED);
            }
            if (question.OnScreen)
            {
                throw new ConflictException(GuestQaErrors.ON_SCREEN);
            }
            question.WithdrawnAt = clock.GetUtcNow();
            await db.SaveChangesAsync();
            await transaction.CommitAsync();
        }
        await DropUpvotesAsync(deckId, session, round, number - 1);
        await revisions.BumpAsync(round.ToString());
        await PublishAsync(deckId);
    }

    // The code's live session when this guest is on its roster, else null.
    private async Task<(string DeckId, Guid Id)?> SessionAsync(string code, string guestId)
    {
        if (await sessions.FindAsync(code) is not { Phase: AudiencePhase.Live, SessionId: { } id } found)
        {
            return null;
        }
        var sessionId = Guid.Parse(id);
        return await db.AudienceJoins.AsNoTracking().AnyAsync(j => j.SessionId == sessionId && j.GuestId == guestId)
            ? (found.DeckId, sessionId)
            : null;
    }

    private async Task DropUpvotesAsync(string deckId, Guid session, Guid round, int position)
    {
        var voters = (await db.PollAnswers.AsNoTracking().Where(a => a.RoundId == round).ToListAsync())
            .Where(a => a.Picks.Contains(position))
            .Select(a => a.GuestId)
            .ToList();
        if (voters.Count == 0)
        {
            return;
        }
        var target = new PollRoundRef(deckId, PollKind.Qa, null, null, session.ToString(), round.ToString(), await db.PollOptions.AsNoTracking().CountAsync(o => o.RoundId == round));
        foreach (var voter in voters)
        {
            try
            {
                if (!await DropAsync(target, round, voter, position))
                {
                    log.LogWarning("An upvote on a withdrawn question of Q&A round {RoundId} could not be dropped; views leave the question out", round);
                }
            }
            catch (Exception ex)
            {
                log.LogError(ex, "Dropping an upvote on a withdrawn question of Q&A round {RoundId} failed", round);
            }
        }
    }

    // True when the pick is gone (written, or the answer no longer holds it, or the round closed); false after the last stale try.
    private async Task<bool> DropAsync(PollRoundRef target, Guid round, string voter, int position)
    {
        for (var attempt = 0; attempt < DROP_ATTEMPTS; attempt++)
        {
            var answer = await db.PollAnswers.AsNoTracking().SingleOrDefaultAsync(a => a.RoundId == round && a.GuestId == voter);
            if (answer is null || !answer.Picks.Contains(position))
            {
                return true;
            }
            var result = await writer.ReplaceAsync(target, voter, [.. answer.Picks.Where(p => p != position)], answer.Revision);
            if (result is not RoundWrite.Stale)
            {
                return true;
            }
        }
        return false;
    }

    private async Task PublishAsync(string deckId)
    {
        try
        {
            await publisher.PublishAsync(deckId);
        }
        catch (Exception ex)
        {
            log.LogError(ex, "Publishing the questions of deck {DeckId} after a withdrawal failed", deckId);
        }
    }
}
