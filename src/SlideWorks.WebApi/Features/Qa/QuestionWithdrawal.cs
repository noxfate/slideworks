using Agoda.IoC.Core;

namespace SlideWorks.WebApi.Features.Qa;

// The withdraw route's service (IQuestionWithdrawal), not built yet.
[RegisterPerRequest(For = typeof(IQuestionWithdrawal))]
public class QuestionWithdrawal : IQuestionWithdrawal
{
    // TODO: withdraw the question: set WithdrawnAt, drop its upvotes, bump the list revision and publish.
    public Task WithdrawAsync(string code, string guestId, int number) => throw new NotImplementedException();
}
