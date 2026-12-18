using System.Data.Common;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore.Diagnostics;
using SlideWorks.WebApi.Tests.Support.Storage;

namespace SlideWorks.WebApi.Tests.Support.ApiOnly.TranslationEngine;

// Makes the next Hide(n) reads of TranslationDebugSettings answer no rows, as a read that ran just before another admin's
// insert would, so a switch's insert meets the row another request made (the savepoint path, SW-1462 C2) on every provider.
// Reads after those pass. Add it with AddTo.
public sealed partial class DebugRowReadHide : DbCommandInterceptor
{
    private int _left;

    public void Hide(int reads) => Volatile.Write(ref _left, reads);

    public void AddTo(IServiceCollection services)
        => services.ConfigureAppDbContext(options => options.AddInterceptors(this));

    public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
        DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
    {
        if (TableRead().IsMatch(command.CommandText) && TakeOne())
        {
            command.CommandText = TableRead().Replace(command.CommandText, "$0 WHERE 1 = 0", 1);
        }
        return ValueTask.FromResult(result);
    }

    private bool TakeOne()
    {
        var left = Volatile.Read(ref _left);
        while (left > 0)
        {
            var seen = Interlocked.CompareExchange(ref _left, left - 1, left);
            if (seen == left)
            {
                return true;
            }
            left = seen;
        }
        return false;
    }

    // FROM "TranslationDebugSettings" AS "t" with no WHERE of its own: the whole-table reads of the one row.
    [GeneratedRegex("FROM \"TranslationDebugSettings\" AS \"\\w+\"(?![\\s\\S]*WHERE)")]
    private static partial Regex TableRead();
}
