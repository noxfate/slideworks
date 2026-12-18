using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// Seeds talks for the translation log's read tests: a deck through the public route, then its run's rows through
// TranslationLogRowSeed (C1), the one place tests write log rows.
public static class LoggedTalks
{
    public static async Task<string> DeckAsync(HttpClient owner, string title = "Q3 roadmap")
    {
        using var created = await owner.PostAsJsonAsync("/api/decks", new { title });
        created.StatusCode.ShouldBe(HttpStatusCode.Created, await created.Content.ReadAsStringAsync());
        return (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
    }

    public static async Task<Guid> RunAsync(IServiceProvider services, string deckId, params SeedLine[] lines)
    {
        var runId = Guid.NewGuid();
        await TranslationLogRowSeed.SeedRunAsync(services, deckId, runId, lines);
        return runId;
    }

    // One logged line with every log column set, as row 0 of admin-translation-log-talk.json.
    public static SeedLine Full(int seq, DateTimeOffset receivedAt) => new(
        seq, "en", seq, receivedAt, Logged: true, "so the road map has three themes", "So the roadmap has three themes.",
        "So, the roadmap has three themes.", CleanupOutcome.Cleaned, "seed-cleanup",
        Deliveries:
        [
            new SeedDelivery("ja", "ロードマップには3つのテーマがあります。", TranslationOutcome.Translated, "hy-mt2-1.8b", 412, 3),
            new SeedDelivery("th", "แผนงานมีสามหัวข้อ", TranslationOutcome.Translated, "hy-mt2-1.8b", 388, 2),
        ]);

    // A logged line that went out as heard to one language, with no revision and no cleanup: the nullable paths are null.
    public static SeedLine AsHeard(int seq, DateTimeOffset receivedAt) => new(
        seq, "en", seq, receivedAt, Logged: true, "first up is search", "First up is search.",
        Deliveries: [new SeedDelivery("ja", "First up is search.", TranslationOutcome.Unreachable, null, 0, 2)]);

    public static SeedLine Unlogged(int seq, DateTimeOffset receivedAt) => new(
        seq, "en", seq, receivedAt, Logged: false, Heard: null,
        Deliveries: [new SeedDelivery("fr", null, TranslationOutcome.Translated, "hy-mt2-1.8b", 300, 2)]);
}
