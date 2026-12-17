using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Features.Qa;
using SlideWorks.WebApi.Tests.Sharing;
using SlideWorks.WebApi.Tests.Support;
using SlideWorks.WebApi.Tests.Support.Timing;

namespace SlideWorks.WebApi.Tests.Qa;

// What a language change starts (Q2, D8, D30): guests are seated through the real hub and the speaker's language is changed
// through the real look and translation settings, and the translations seam is a double that records each backfill as
// "{deck}/{language}" and can hold or fail one. The questions' own translation is Q1's, tested there. QuestionBackfill logs
// when a backfill has ended and its quiet window has started, which is what a test waits on before it calls again. Each test
// uses a deck of its own, since the app is shared by the fixture. Sam owns every deck.
[TestFixture]
[CancelAfter(60000)]
public class QuestionLanguageEventsTests : ApiTestFixture
{
    private readonly List<IAsyncDisposable> _connections = [];

    private CapturingLoggerProvider _logs = null!;

    private CapturingLoggerProvider _eventLogs = null!;

    protected override Action<IServiceCollection>? ConfigureTestServices => services =>
    {
        _logs = CapturingLoggerProvider.Replace<QuestionBackfill>(services);
        _eventLogs = CapturingLoggerProvider.Replace<QuestionLanguageEvents>(services);
        services.AddSingleton<ControlledTranslations>().AddSingleton<IQuestionTranslations>(provider => provider.GetRequiredService<ControlledTranslations>());
        FakeQuestionPublisher.AddTo(services);
    };

    private ControlledTranslations Translations => Factory.Services.GetRequiredService<ControlledTranslations>();

    private FakeQuestionPublisher Publisher => Factory.Services.GetRequiredService<FakeQuestionPublisher>();

    [TearDown]
    public async Task CleanUpAsync()
    {
        Translations.ReleaseAll();
        foreach (var connection in _connections)
        {
            await connection.DisposeAsync();
        }
        _connections.Clear();
    }

    [Test]
    public async Task SetLanguage_WhenGuestPicksTh_ShouldBackfillTh()
    {
        var (deck, code) = await LiveDeckAsync("en", "th");

        await SeatAsync(code, "th");

        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/th")), "the backfill");
        Translations.CallsFor(deck).ShouldBe([$"{deck}/th"]);
    }

    [Test]
    public async Task SetLanguage_WhenGuestPicksTheDecksPrimary_ShouldStillAskOnce()
    {
        var (deck, code) = await LiveDeckAsync("en", "th");

        await SeatAsync(code, "en");

        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/en")), "the backfill");
        Translations.CallsFor(deck).ShouldBe([$"{deck}/en"]);
    }

    [Test]
    public async Task SetLanguage_WhenUnknownCode_ShouldNotBackfill()
    {
        var (deck, code) = await LiveDeckAsync("en", "th");
        var guest = await JoinedAsync(code);

        await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", code, "xx");

        // The hub seats the guest in the primary, so the one backfill is the primary's and none names the unknown code.
        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/en")), "the backfill");
        Translations.CallsFor(deck).ShouldBe([$"{deck}/en"]);
    }

    [Test]
    public async Task ReaderLanguageAsync_WhenCodeIsNotInTheCatalogue_ShouldNotBackfill()
    {
        var deck = await DeckAsync("en", "th");

        await Events.ReaderLanguageAsync(deck, "xx", CancellationToken.None);
        await Events.ReaderLanguageAsync(deck, "th", CancellationToken.None);

        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/th")), "the marker backfill");
        Translations.CallsFor(deck).ShouldBe([$"{deck}/th"]);
    }

    [Test]
    public async Task SetLanguage_WhenYue_ShouldBackfillYueNotZhHant()
    {
        var (deck, code) = await LiveDeckAsync("en", "yue");

        await SeatAsync(code, "yue");

        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/yue")), "the backfill");
        Translations.CallsFor(deck).ShouldBe([$"{deck}/yue"]);
    }

    [Test]
    public async Task SetLanguage_When50GuestsPickThAtOnce_ShouldBackfillAtMostTwice()
    {
        var (deck, code) = await LiveDeckAsync("en", "th");
        Translations.Hold($"{deck}/th");
        var first = await JoinedAsync(code);
        await first.Connection.InvokeAsync<JsonElement>("SetLanguage", code, "th");
        await Translations.EnteredAsync($"{deck}/th");
        var others = new List<GuestClient>();
        for (var guest = 1; guest < 50; guest++)
        {
            others.Add(await JoinedAsync(code));
        }

        await Task.WhenAll(others.Select(other => other.Connection.InvokeAsync<JsonElement>("SetLanguage", code, "th")));
        Translations.Release($"{deck}/th");
        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Count(c => c == $"{deck}/th") >= 2), "the trailing backfill");
        await SeatAsync(code, "ja");

        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/ja")), "the marker backfill");
        Translations.CallsFor(deck).Count(c => c == $"{deck}/th").ShouldBe(2);
    }

    [Test]
    public async Task SetLanguage_WhenThenJa_ShouldBackfillBoth()
    {
        var (deck, code) = await LiveDeckAsync("en", "th", "ja");
        var guest = await JoinedAsync(code);

        await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", code, "th");
        await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", code, "ja");

        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/th") && calls.Contains($"{deck}/ja")), "both backfills");
        Translations.CallsFor(deck).Order().ShouldBe([$"{deck}/ja", $"{deck}/th"]);
    }

    [Test]
    public async Task SetLanguage_WhenBackfillThrows_ShouldStillReturnTheState()
    {
        var (deck, code) = await LiveDeckAsync("en", "th");
        Translations.FailFor($"{deck}/th");
        var guest = await JoinedAsync(code);

        var state = await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", code, "th");

        state.GetProperty("type").GetString().ShouldBe("audienceState");
        await Bounded.AwaitAsync(_logs.WhenLogged(line => line.Contains($"failed for deck {deck} in th")), "the logged failure");
        _logs.Lines.Any(line => line.Contains("backfill failed")).ShouldBeFalse();
    }

    [Test]
    public async Task SetLanguage_WhenBackfillIsSlow_ShouldNotHoldTheHubCall()
    {
        var (deck, code) = await LiveDeckAsync("en", "th");
        Translations.Hold($"{deck}/th");
        var guest = await JoinedAsync(code);

        var state = await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", code, "th");

        await Translations.EnteredAsync($"{deck}/th");
        state.GetProperty("type").GetString().ShouldBe("audienceState");
        Translations.CallsFor(deck).ShouldBe([$"{deck}/th"]);
    }

    [Test]
    public async Task SetLook_WhenCaptionsLanguageBecomesJa_ShouldBackfillJa()
    {
        var deck = await DeckAsync("en", "th", "ja");

        await PutLookAsync(deck, """{ "chrome": { "captionsLanguage": "ja" } }""");

        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/ja")), "the backfill");
        Translations.CallsFor(deck).ShouldBe([$"{deck}/ja"]);
    }

    [Test]
    public async Task SetTranslations_WhenTurnedOff_ShouldBackfillThePrimary()
    {
        var deck = await DeckAsync("th", "en", "ja");

        using var response = await Client.PutAsJsonAsync($"/api/decks/{deck}/translations", new { enabled = false });

        response.EnsureSuccessStatusCode();
        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/th")), "the backfill");
        Translations.CallsFor(deck).ShouldBe([$"{deck}/th"]);
    }

    [Test]
    public async Task SetLook_WhenCaptionsLanguageBecomesJa_ShouldPublishQuestionControlInJaBeforeAnyTranslation()
    {
        var deck = await DeckAsync("en", "th", "ja");
        Translations.Hold($"{deck}/ja");

        await PutLookAsync(deck, """{ "chrome": { "captionsLanguage": "ja" } }""");

        await Translations.EnteredAsync($"{deck}/ja");
        Publisher.PublishesOf(deck).ShouldBe(1);
        await using var scope = Factory.Services.CreateAsyncScope();
        (await scope.ServiceProvider.GetRequiredService<ISpeakerLanguage>().ForDeckAsync(deck, CancellationToken.None)).ShouldBe("ja");
    }

    [Test]
    public async Task SetLook_WhenPublishFails_ShouldStillBackfill()
    {
        var deck = await DeckAsync("en", "th", "ja");
        Publisher.FailWith(new InvalidOperationException("publish refused"));
        try
        {
            await PutLookAsync(deck, """{ "chrome": { "captionsLanguage": "ja" } }""");

            await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/ja")), "the backfill");
            Translations.CallsFor(deck).ShouldBe([$"{deck}/ja"]);
            await Bounded.AwaitAsync(_eventLogs.WhenLogged(line => line.Contains($"failed for deck {deck}")), "the logged failure");
            var failure = _eventLogs.Lines.Single(line => line.Contains($"failed for deck {deck}"));
            failure.Split('\n')[0].ShouldEndWith($"Publishing questionControl after a language change failed for deck {deck}");
        }
        finally
        {
            Publisher.Reset();
        }
    }

    [Test]
    public async Task ReaderLanguageAsync_WhenCalledAgainInsideTheQuietWindow_ShouldNotBackfillAgain()
    {
        var deck = await DeckAsync("en", "th");
        await Events.ReaderLanguageAsync(deck, "th", CancellationToken.None);
        await Bounded.AwaitAsync(_logs.WhenLogged(line => line.Contains($"ended for deck {deck} in th")), "the first backfill's end");

        await Events.ReaderLanguageAsync(deck, "th", CancellationToken.None);
        await Events.ReaderLanguageAsync(deck, "ja", CancellationToken.None);
        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/ja")), "the marker backfill");
        var insideTheWindow = Translations.CallsFor(deck).Count(c => c == $"{deck}/th");
        Clock.Advance(QuestionBackfill.QuietWindow + TimeSpan.FromMilliseconds(1));
        await Events.ReaderLanguageAsync(deck, "th", CancellationToken.None);
        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Count(c => c == $"{deck}/th") >= 2), "the second backfill");

        insideTheWindow.ShouldBe(1);
    }

    [Test]
    public async Task SetLanguage_WhenGuestReconnectsAndPicksThAgain_ShouldBeCoalesced()
    {
        var (deck, code) = await LiveDeckAsync("en", "th");
        var guest = await JoinedAsync(code);
        await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", code, "th");
        await Bounded.AwaitAsync(_logs.WhenLogged(line => line.Contains($"ended for deck {deck} in th")), "the first backfill's end");
        await guest.DisposeAsync();

        await SeatAsync(code, "th");
        await SeatAsync(code, "ja");

        await Bounded.AwaitAsync(Translations.Backfilled.WhenAsync(calls => calls.Contains($"{deck}/ja")), "the marker backfill");
        Translations.CallsFor(deck).Count(c => c == $"{deck}/th").ShouldBe(1);
    }

    private IQuestionLanguageEvents Events => Factory.Services.GetRequiredService<IQuestionLanguageEvents>();

    private async Task<string> DeckAsync(string primary, params string[] languages)
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        await new TranslationRowSeed(Factory.Services).SettingsAsync(deck, true, primary, languages);
        return deck;
    }

    private async Task<(string Deck, string Code)> LiveDeckAsync(string primary, params string[] languages)
    {
        var deck = await DeckAsync(primary, languages);
        var response = await Client.PostAsync($"/api/decks/{deck}/live", null);
        response.EnsureSuccessStatusCode();
        var code = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString()!;
        return (deck, code);
    }

    private async Task<GuestClient> JoinedAsync(string code)
    {
        var guest = await GuestClient.ConnectAsync(Factory);
        _connections.Add(guest);
        await guest.Connection.InvokeAsync<JsonElement>("JoinAudience", code);
        return guest;
    }

    // A new guest joins and picks the language.
    private async Task SeatAsync(string code, string language)
    {
        var guest = await JoinedAsync(code);
        await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", code, language);
    }

    private async Task PutLookAsync(string deck, string body)
    {
        using var response = await Client.PutAsync($"/api/decks/{deck}/look", new StringContent(body, Encoding.UTF8, "application/json"));
        response.EnsureSuccessStatusCode();
    }

    // IQuestionTranslations that translates nothing: it records each backfill as "{deck}/{language}", holds one a test armed
    // until it is released, and throws for one a test marked. Shared by the app, so a test reads only its own deck's calls.
    public sealed class ControlledTranslations : IQuestionTranslations
    {
        private readonly Lock _gate = new();
        private readonly Dictionary<string, Gate> _gates = [];
        private readonly HashSet<string> _failing = [];

        public CollectedItems<string> Backfilled { get; } = new();

        public IReadOnlyList<string> CallsFor(string deckId) => [.. Backfilled.Items.Where(call => call.StartsWith($"{deckId}/", StringComparison.Ordinal))];

        public void Hold(string call)
        {
            lock (_gate)
            {
                _gates[call] = new Gate();
                _gates[call].Arm(call);
            }
        }

        public Task EnteredAsync(string call) => GateOf(call).EnteredAsync();

        public void Release(string call) => GateOf(call).Release();

        public void ReleaseAll()
        {
            lock (_gate)
            {
                _gates.Values.ToList().ForEach(gate => gate.Release());
            }
        }

        public void FailFor(string call)
        {
            lock (_gate)
            {
                _failing.Add(call);
            }
        }

        public Task QueueAsync(string deckId, Guid roundId, int position, DateTimeOffset askedAt, CancellationToken cancellationToken) => Task.CompletedTask;

        public async Task BackfillAsync(string deckId, string language, CancellationToken cancellationToken)
        {
            var call = $"{deckId}/{language}";
            Gate? gate;
            bool fails;
            lock (_gate)
            {
                _gates.TryGetValue(call, out gate);
                fails = _failing.Contains(call);
            }
            Backfilled.Add(call);
            if (gate is not null)
            {
                await gate.PassAsync(call);
            }
            if (fails)
            {
                throw new InvalidOperationException("the model is down");
            }
        }

        private Gate GateOf(string call)
        {
            lock (_gate)
            {
                return _gates[call];
            }
        }
    }
}
