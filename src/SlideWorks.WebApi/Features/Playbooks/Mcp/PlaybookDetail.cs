using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Playbooks.Views;

namespace SlideWorks.WebApi.Features.Playbooks.Mcp;

// The playbook in get_playbook's structured content: everything but the prompt and the pages' text, which are in the text
// content only. Parts lists each part without its text.
public sealed record PlaybookDetail(
    string Id,
    string ShortName,
    string Name,
    string Purpose,
    long Revision,
    string Source,
    string? Owner,
    Visibility Visibility,
    PlaybookTemplateView? Template,
    IReadOnlyList<PlaybookInput> Inputs,
    IReadOnlyList<PlaybookPartView> Parts);
