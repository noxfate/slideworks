using System.Text;
using SlideWorks.WebApi.Features.Pages.Views;

namespace SlideWorks.WebApi.Features.Pages.Mcp;

// The Markdown brief try_page gives an agent, and the steps it lists (SW-1430 C6, D7): one page run on its own as if it were
// a playbook with only this page in it. Pure: no I/O. The wording is the contract's, word for word.
public static class TryPageBrief
{
    public static readonly IReadOnlyList<string> STEPS =
    [
        "The page may name inputs in bold. A playbook would declare them. Ask the person for the ones you need, in one message.",
        "Gather the data with your own tools.",
        "Call create_deck with no template and a title that starts \"Try: \", then build what the page describes.",
        "Run check_deck. Fix every error and warning.",
        "Give the person the link, and say it's a try they can delete.",
    ];

    public static string From(PageEditorView page)
    {
        var text = new StringBuilder();
        text.Append($"# Trying a page: {page.Name}  ({page.ShortName} · {page.Id} · revision {page.Revision})\n");
        var whose = page.Owner == null ? "Yours" : $"By {page.Owner}";
        var who = page.Visibility == Visibility.Public ? "public" : "private";
        text.Append($"{whose}, {who}.\n");
        text.Append("You're trying one page on its own, as if it were a playbook with only this page in it.\n");
        text.Append("\n## How to run it\n\n");
        for (var i = 0; i < STEPS.Count; i++)
        {
            text.Append($"{i + 1}. {STEPS[i]}\n");
        }

        text.Append($"\n## Page\n\n{page.Text}\n");
        return text.ToString();
    }
}
