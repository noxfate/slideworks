using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Features.Qa;

namespace SlideWorks.WebApi.Tests.Support;

// IQuestionWithdrawal for tests that need a withdrawal without the real rules: each test sets the refusal a join code answers
// with (an exception the seam throws, as the real one does) or none for an accepted withdrawal, and every call records its code,
// guest and number, in order. Add it with FakeQuestionWithdrawal.AddTo. The app, and so this fake, is shared by every test in a
// fixture: each test uses a code of its own, or calls Reset when it is done.
public sealed class FakeQuestionWithdrawal : IQuestionWithdrawal
{
    private readonly Lock _gate = new();
    private readonly Dictionary<string, Exception> _refusals = new(StringComparer.Ordinal);
    private readonly List<(string Code, string GuestId, int Number)> _calls = [];

    public static void AddTo(IServiceCollection services)
        => services.AddSingleton<FakeQuestionWithdrawal>().AddSingleton<IQuestionWithdrawal>(provider => provider.GetRequiredService<FakeQuestionWithdrawal>());

    // The next withdrawals for this code are refused with this exception.
    public void Refuse(string code, Exception refusal)
    {
        lock (_gate)
        {
            _refusals[code] = refusal;
        }
    }

    // Every withdrawal for this code, in order.
    public IReadOnlyList<(string GuestId, int Number)> CallsFor(string code)
    {
        lock (_gate)
        {
            return [.. _calls.Where(c => c.Code == code).Select(c => (c.GuestId, c.Number))];
        }
    }

    // Forgets every refusal and call.
    public void Reset()
    {
        lock (_gate)
        {
            _refusals.Clear();
            _calls.Clear();
        }
    }

    public Task WithdrawAsync(string code, string guestId, int number)
    {
        lock (_gate)
        {
            _calls.Add((code, guestId, number));
            return _refusals.TryGetValue(code, out var refusal) ? Task.FromException(refusal) : Task.CompletedTask;
        }
    }
}
