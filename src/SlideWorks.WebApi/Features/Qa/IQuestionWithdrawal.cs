namespace SlideWorks.WebApi.Features.Qa;

// A guest withdrawing their own question (D7, C8). Code is the audience session's join code, guestId the sw_guest cookie's
// value and number the question's 1-based number in the open round. A soft delete: WithdrawnAt is set, the question's upvotes
// are dropped and the list revision moves. Refusals are thrown and write nothing: NotFoundException(no_question) when the
// question isn't the guest's or doesn't exist, ConflictException(answered) once it is answered, ConflictException(on_screen)
// while it is on the big screen. Per request, because it uses the database.
public interface IQuestionWithdrawal
{
    Task WithdrawAsync(string code, string guestId, int number);
}
