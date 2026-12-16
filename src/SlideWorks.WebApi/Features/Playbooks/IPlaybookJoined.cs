using SlideWorks.WebApi.Features.Playbooks.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Playbooks;

// The joined prompt of a saved playbook as the actor reads it (SW-1430 C3, C4). A playbook the actor can't see is
// NotFoundException.
public interface IPlaybookJoined
{
    Task<PlaybookJoinedView> JoinedAsync(ICurrentActor actor, string id);
}
