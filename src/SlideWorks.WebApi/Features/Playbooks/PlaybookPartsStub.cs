using Agoda.IoC.Core;
using Microsoft.EntityFrameworkCore;
using SlideWorks.WebApi.Data;
using SlideWorks.WebApi.Features.Playbooks.Data;
using SlideWorks.WebApi.Features.Playbooks.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Playbooks;

// TODO: every playbook is its own text alone and no part rows are written or read; replaced by the store that reads and writes
// the PlaybookParts and Pages tables.
[RegisterPerRequest(For = typeof(IPlaybookParts))]
public sealed class PlaybookPartsStub(AppDbContext db) : IPlaybookParts
{
    public async Task<IReadOnlyList<ResolvedPart>> ResolveAsync(ICurrentActor actor, string playbookId)
    {
        var prompt = await db.Playbooks.AsNoTracking().Where(p => p.Id == playbookId).Select(p => p.Prompt).SingleAsync();
        return [new ResolvedPart(PlaybookPartKind.Prompt, null, null, null, null, null, null, null, prompt, null)];
    }

    public Task<IReadOnlyList<PlaybookPartView>> ViewsAsync(ICurrentActor actor, PlaybookRecord playbook)
        => Task.FromResult<IReadOnlyList<PlaybookPartView>>([new PlaybookPartView(PlaybookPartKind.Prompt, null, null, null, null, null, null, playbook.Prompt.Length, null)]);

    public Task<IReadOnlyDictionary<string, PlaybookPartsSummary>> SummariesAsync(ICurrentActor actor, IReadOnlyCollection<string> playbookIds)
        => Task.FromResult<IReadOnlyDictionary<string, PlaybookPartsSummary>>(playbookIds.ToDictionary(id => id, _ => new PlaybookPartsSummary(0, true, 0)));

    public Task<IReadOnlyList<PlaybookPageRef>> WriteAsync(ICurrentActor actor, PlaybookRecord playbook, IReadOnlyList<PlaybookPartWrite>? parts, bool makePagesPublic)
        => Task.FromResult<IReadOnlyList<PlaybookPageRef>>([]);

    public Task CopyAsync(string fromId, string toId) => Task.CompletedTask;
}
