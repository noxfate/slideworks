using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Playbooks;
using SlideWorks.WebApi.Features.Playbooks.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Tests.Support;

// IPlaybookVisibility for route tests: answers the playbook-visibility sample and the notice of playbooks.json, and records
// its calls as "Method id" with the arguments it last received.
public sealed class FakePlaybookVisibility : IPlaybookVisibility
{
    private readonly Lock _gate = new();
    private readonly List<string> _calls = [];

    public Visibility? LastVisibility { get; private set; }

    public bool? LastMakePagesPublic { get; private set; }

    public static void Register(IServiceCollection services)
        => services.AddSingleton<FakePlaybookVisibility>().AddSingleton<IPlaybookVisibility>(provider => provider.GetRequiredService<FakePlaybookVisibility>());

    public IReadOnlyList<string> Calls()
    {
        lock (_gate)
        {
            return [.. _calls];
        }
    }

    public Task<PlaybookVisibilityView> SetAsync(ICurrentActor actor, string id, Visibility visibility, bool makePagesPublic)
    {
        LastVisibility = visibility;
        LastMakePagesPublic = makePagesPublic;
        Record($"Set {id}");
        return Task.FromResult(PlaybookScreenShapes.Sample<PlaybookVisibilityView>(PlaybookScreenShapes.VISIBILITY_FILE));
    }

    public Task<PlaybookNoticeView?> NoticeAsync(ICurrentActor actor)
        => Task.FromResult(PlaybookScreenShapes.Sample<PlaybooksView>(PlaybookScreenShapes.LIST_FILE).Notice);

    public Task DismissNoticeAsync(ICurrentActor actor)
    {
        Record("DismissNotice");
        return Task.CompletedTask;
    }

    private void Record(string call)
    {
        lock (_gate)
        {
            _calls.Add(call);
        }
    }
}
