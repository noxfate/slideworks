using Agoda.IoC.Core;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Playbooks.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Playbooks;

// TODO: answers the asked visibility, writes nothing and has no notice; replaced by the store that changes Playbooks.Visibility
// and reads PlaybookVisibilityChanges.
[RegisterPerRequest(For = typeof(IPlaybookVisibility))]
public sealed class PlaybookVisibilityStub : IPlaybookVisibility
{
    public Task<PlaybookVisibilityView> SetAsync(ICurrentActor actor, string id, Visibility visibility, bool makePagesPublic)
        => Task.FromResult(new PlaybookVisibilityView(visibility, []));

    public Task<PlaybookNoticeView?> NoticeAsync(ICurrentActor actor) => Task.FromResult<PlaybookNoticeView?>(null);

    public Task DismissNoticeAsync(ICurrentActor actor) => Task.CompletedTask;
}
