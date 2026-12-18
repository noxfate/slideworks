using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Data;

namespace SlideWorks.WebApi.Features.TranslationEngine.Settings;

[RegisterPerRequest(For = typeof(ITranslationLogSwitch))]
public sealed class TranslationLogSwitch(AppDbContext db) : ITranslationLogSwitch
{
    public Task<bool> IsOnAsync(CancellationToken cancellationToken)
        => db.TranslationDebugSettings.AsNoTracking().Select(row => row.TranslationLog).SingleOrDefaultAsync(cancellationToken);
}
