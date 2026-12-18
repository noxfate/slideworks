using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace SlideWorks.WebApi.Tests.Support.Timing;

// Holds the next SELECT from one table after it has run, before the caller sees its rows, so a test can write between a
// command's read and its writes. It holds one read once: Arm it, start the call, await EnteredAsync, do the competing write,
// then Release. Bounded by Gate.DefaultLimit: a hold nobody releases fails the held read with a TimeoutException. Add one
// instance to the host (ConfigureAppDbContext); unarmed, every command passes straight through.
public sealed class AfterReadGate(string table) : DbCommandInterceptor
{
    private readonly Lock _lock = new();
    private TaskCompletionSource? _entered;
    private TaskCompletionSource? _release;
    private bool _armed;

    public void Arm()
    {
        lock (_lock)
        {
            _entered = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            _release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            _armed = true;
        }
    }

    public async Task EnteredAsync()
    {
        Task entered;
        lock (_lock)
        {
            entered = _entered?.Task ?? throw new InvalidOperationException("The gate is not armed.");
        }
        var bound = Task.Delay(Gate.DefaultLimit);
        if (await Task.WhenAny(entered, bound) == bound)
        {
            throw new TimeoutException($"No {table} read reached the gate within {Gate.DefaultLimit.TotalSeconds:0.#} seconds.");
        }
    }

    public void Release()
    {
        lock (_lock)
        {
            _armed = false;
            _release?.TrySetResult();
        }
    }

    public override async ValueTask<DbDataReader> ReaderExecutedAsync(DbCommand command, CommandExecutedEventData eventData, DbDataReader result, CancellationToken cancellationToken = default)
    {
        Task? hold = null;
        lock (_lock)
        {
            if (_armed && command.CommandText.Contains($"FROM \"{table}\"", StringComparison.Ordinal))
            {
                _armed = false;
                _entered?.TrySetResult();
                hold = _release?.Task;
            }
        }
        if (hold != null)
        {
            var bound = Task.Delay(Gate.DefaultLimit, cancellationToken);
            if (await Task.WhenAny(hold, bound) == bound)
            {
                throw new TimeoutException($"The held {table} read was not released within {Gate.DefaultLimit.TotalSeconds:0.#} seconds.");
            }
        }
        return result;
    }
}
