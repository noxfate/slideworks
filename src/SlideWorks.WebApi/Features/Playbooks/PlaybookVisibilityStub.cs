using Agoda.IoC.Core;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Playbooks.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Playbooks;

// TODO: answers the playbook-visibility.json sample whatever is asked, writes nothing and has no notice; replaced by the store that changes Playbooks.Visibility
// and reads PlaybookVisibilityChanges.
[RegisterPerRequest(For = typeof(IPlaybookVisibility))]
public sealed class PlaybookVisibilityStub : IPlaybookVisibility
{
    public Task<PlaybookVisibilityView> SetAsync(ICurrentActor actor, string id, Visibility visibility, bool makePagesPublic)
        => Task.FromResult(new PlaybookVisibilityView(Visibility.Public, [new PlaybookPageRef("pg_Wd5nHc7Pz2Lq", "Stakeholder voice")]));

    public Task<PlaybookNoticeView?> NoticeAsync(ICurrentActor actor) => Task.FromResult<PlaybookNoticeView?>(null);

    public Task DismissNoticeAsync(ICurrentActor actor) => Task.CompletedTask;
}
