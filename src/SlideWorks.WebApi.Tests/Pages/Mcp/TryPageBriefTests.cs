using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Pages.Mcp;
using SlideWorks.WebApi.Features.Pages.Views;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Pages.Mcp;

// TryPageBrief.From is pure, so these read its Markdown and steps straight from the page sample, for the caller's own page,
// someone else's public one and someone else's private one (which a reader normally can't see, so the wording is only pinned).
[TestFixture]
public class TryPageBriefTests
{
    private static PageEditorView Sample => PageScreenShapes.Sample<PageEditorView>(PageScreenShapes.EDITOR_FILE);

    [Test]
    public void From_WhenPageIsYoursAndPublic_ShouldWriteTheWholeBrief()
    {
        var page = Sample with { Owner = null, Visibility = Visibility.Public };

        TryPageBrief.From(page).ShouldBe($"""
            # Trying a page: ShipLean sprint data  (shiplean-sprint-data · pg_K3m9QaV2xR8t · revision 4)
            Yours, public.
            You're trying one page on its own, as if it were a playbook with only this page in it.

            ## How to run it

            1. The page may name inputs in bold. A playbook would declare them. Ask the person for the ones you need, in one message.
            2. Gather the data with your own tools.
            3. Call create_deck with no template and a title that starts "Try: ", then build what the page describes.
            4. Run check_deck. Fix every error and warning.
            5. Give the person the link, and say it's a try they can delete.

            ## Page

            {page.Text}

            """);
    }

    [Test]
    public void From_WhenPageIsSomeoneElsesPublic_ShouldNameTheOwner()
    {
        var page = Sample with { Owner = "Mira Okafor", Visibility = Visibility.Public };

        var lines = TryPageBrief.From(page).Split('\n');

        lines[1].ShouldBe("By Mira Okafor, public.");
    }

    [Test]
    public void From_WhenPageIsSomeoneElsesPrivate_ShouldSayPrivate()
    {
        var page = Sample with { Owner = "Mira Okafor", Visibility = Visibility.Private };

        var lines = TryPageBrief.From(page).Split('\n');

        lines[1].ShouldBe("By Mira Okafor, private.");
    }

    [Test]
    public void Steps_WhenListed_ShouldBeTheFiveNumberedLinesOfTheBrief()
    {
        var brief = TryPageBrief.From(Sample);

        TryPageBrief.STEPS.Count.ShouldBe(5);
        for (var i = 0; i < TryPageBrief.STEPS.Count; i++)
        {
            brief.ShouldContain($"\n{i + 1}. {TryPageBrief.STEPS[i]}\n");
        }
    }
}
