using Agoda.IoC.Core;
using SlideWorks.WebApi.Features.Pages.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Pages;

// TODO: answers the screen samples (src/contracts/screens/page-editor.json and page-visibility.json) and writes nothing;
// replaced by the store that writes the Pages and PlaybookParts tables.
[RegisterPerRequest(For = typeof(IPageCommands))]
public sealed class PageCommandsStub : IPageCommands
{
    private static readonly PageVisibilityView VISIBILITY = new(Visibility.Private, true, 1, [new PagePlaybookName("pbk_7Hq2xVm4Tn8K", "Sprint review")]);

    public Task<PageEditorView> CreateAsync(ICurrentActor actor, PageWrite write) => Task.FromResult(PageQueriesStub.Editor);

    public Task<PageEditorView> UpdateAsync(ICurrentActor actor, string id, PagePatch patch, long? revision) => Task.FromResult(PageQueriesStub.Editor);

    public Task<PageVisibilityView> SetVisibilityAsync(ICurrentActor actor, string id, Visibility visibility, bool confirm) => Task.FromResult(VISIBILITY);

    public Task<int> DeleteAsync(ICurrentActor actor, string id) => Task.FromResult(PageQueriesStub.Editor.UsedIn.Yours.Count + PageQueriesStub.Editor.UsedIn.Others);

    public Task<PageEditorView> DuplicateAsync(ICurrentActor actor, string id) => Task.FromResult(PageQueriesStub.Editor);
}
