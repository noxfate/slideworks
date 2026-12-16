namespace SlideWorks.WebApi.Features.Playbooks;

// The words of the one-time notice about playbooks that were shared by link or with named people (SW-1430 C8, D3). Pure.
public static class PlaybookNoticeText
{
    public const string LINK = "Link";

    public const string HEADLINE = "Sharing for playbooks is now Private or Public.";

    // The headline, then one line for each playbook, in the order given. Empty when there are none.
    public static IReadOnlyList<string> Lines(IReadOnlyList<PlaybookNoticeRow> rows)
        => rows.Count == 0 ? [] : [HEADLINE, .. rows.Select(Line)];

    private static string Line(PlaybookNoticeRow row)
        => row.WasAccess == LINK
            ? $"{row.Name} was shared by link, so it's Public now."
            : $"{row.Name} was shared with {row.NamedCount} named {Person(row.NamedCount)}, so it's Private now. Make it Public if they still need it.";

    private static string Person(int count) => count == 1 ? "person" : "people";
}
