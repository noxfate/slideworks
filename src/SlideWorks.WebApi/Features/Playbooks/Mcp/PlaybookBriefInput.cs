using SlideWorks.WebApi.Features.Playbooks.Views;

namespace SlideWorks.WebApi.Features.Playbooks.Mcp;

// What PlaybookBrief.From writes the brief from: the playbook as the reader sees it (its owner name, its template view and
// whether they can use it all come with the view), Source, "yours" or "public", and the parts resolved for the reader,
// which PromptJoin turns into the prompt.
public sealed record PlaybookBriefInput(PlaybookEditorView Playbook, string Source, IReadOnlyList<ResolvedPart> Parts);
