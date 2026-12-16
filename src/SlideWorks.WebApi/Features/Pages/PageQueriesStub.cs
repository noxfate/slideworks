using Agoda.IoC.Core;
using SlideWorks.WebApi.Features.Pages.Views;
using SlideWorks.WebApi.Infrastructure.Identity;

namespace SlideWorks.WebApi.Features.Pages;

// TODO: answers the screen samples (src/contracts/screens/pages.json and page-editor.json) and reads no table; replaced by
// the store that reads the Pages, PlaybookParts, Playbooks and Users tables.
[RegisterPerRequest(For = typeof(IPageQueries))]
public sealed class PageQueriesStub : IPageQueries
{
    private const string SPRINT_TEXT = "## Sprint data from ShipLean\n- Use the ShipLean MCP. Call `sprint_review` for the sprint in the **sprint** input.\n- Keep: the sprint goal, items closed, and items carried over with the reason from their last comment.\n- If the person gave a **team**, keep only that team's items.\n- If ShipLean isn't connected, stop and tell the person. Don't guess the numbers.";

    private const string VOICE_TEXT = "## Voice\nWrite for people who weren't in the sprint. Say what changed for them, not the ticket title: \"Hosts can now refund in one step\", not \"SW-812 refund flow\".";

    private const string HOUSE_TEXT = "## House rules\n- No more than 10 slides. One idea per slide.\n- Titles say the point, e.g. \"Checkout is 20% faster\", not \"Performance\".\n- Speaker notes on every slide: who did the work, and where each number came from.\n- Plain words. Spell out an acronym the first time.";

    private const string RELEASES_TEXT = "## Releases and incidents\n- If you have the analytics MCP, get the releases and incidents between the sprint's start and end dates.\n- If you don't, skip this and say so at the end.";

    private const string INCIDENT_TEXT = "## Timeline\n- Read the incident channel with the Slack MCP, from the first page to the all-clear.\n- One row per event: time (UTC), who, what. Merge anything within 2 minutes.";

    private const string SPRINT_PURPOSE = "How to read a sprint's goal, closed items and carried-over items from the ShipLean MCP";

    public static PageEditorView Editor { get; } = new(
        "pg_K3m9QaV2xR8t", "ShipLean sprint data", "shiplean-sprint-data", SPRINT_PURPOSE, SPRINT_TEXT, Visibility.Public, 4, true, null,
        new PageUsedIn(
            [new PagePlaybookRef("pbk_7Hq2xVm4Tn8K", "Sprint review", Visibility.Public), new PagePlaybookRef("pbk_Bq7mXr2Vc9Hd", "Quarterly update", Visibility.Private)],
            1),
        "3 Dec 2026", "Yesterday, Sam Rivera via the web", "https://slideworks.example/playbooks/pages/pg_K3m9QaV2xR8t", "slideworks.example");

    // The sample lists other people's pages first only because JsonShape takes the first row as the example for every row,
    // and the actor's own rows have a null owner. The store lists the actor's own pages first (C2).
    private static readonly PagesView LIST = new(
        [
            new PageRowView("pg_Rb8vJm4Xt6Ne", "house-deck-rules", "House deck rules", "Slide count, titles, speaker notes and plain words for every deck we make", Visibility.Public, "Mira Okafor", new PageUsedInCounts(14, 1), HOUSE_TEXT.Length, "2 hours ago"),
            new PageRowView("pg_Hs2qYk9Dc5Vw", "releases-and-incidents", "Releases and incidents", "Releases and incidents in a date range from the analytics MCP, with a fallback when it isn't there", Visibility.Public, "Alex Chen", new PageUsedInCounts(5, 0), RELEASES_TEXT.Length, "4 Dec"),
            new PageRowView("pg_Zf6tLp3Gm7Ba", "incident-timeline", "Incident timeline", "A minute-by-minute timeline from the incident channel and the pager", Visibility.Public, "Alex Chen", new PageUsedInCounts(2, 0), INCIDENT_TEXT.Length, "1 Dec"),
            new PageRowView("pg_K3m9QaV2xR8t", "shiplean-sprint-data", "ShipLean sprint data", SPRINT_PURPOSE, Visibility.Public, null, new PageUsedInCounts(3, 2), SPRINT_TEXT.Length, "Yesterday"),
            new PageRowView("pg_Wd5nHc7Pz2Lq", "stakeholder-voice", "Stakeholder voice", "Write for people who weren't in the room: outcomes, not ticket titles", Visibility.Private, null, new PageUsedInCounts(2, 2), VOICE_TEXT.Length, "3 days ago"),
        ],
        null);

    public Task<PagesView> ListAsync(ICurrentActor actor, PageScope scope, string? q, string? cursor) => Task.FromResult(LIST);

    public Task<PageEditorView> GetAsync(ICurrentActor actor, string id) => Task.FromResult(Editor);

    public Task<PageResolution> ResolveAsync(ICurrentActor actor, string idOrShortName) => Task.FromResult(new PageResolution(Editor, null));
}
