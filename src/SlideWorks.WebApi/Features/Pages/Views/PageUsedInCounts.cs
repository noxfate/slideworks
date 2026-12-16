namespace SlideWorks.WebApi.Features.Pages.Views;

// How many live playbooks use a page: Playbooks counts those where the page is not missing for the playbook's owner, Yours
// those the actor owns.
public sealed record PageUsedInCounts(int Playbooks, int Yours);
