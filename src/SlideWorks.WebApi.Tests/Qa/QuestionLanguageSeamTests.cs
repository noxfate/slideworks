using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.WebApi.Features.Qa;
using SlideWorks.WebApi.Tests.Sharing;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Qa;

// The speaker's language (D20) and the three places that tell IQuestionLanguageEvents about a language change: the hub when
// a guest picks a language, and the look and the translation settings when the speaker's language may have changed. The
// real hub and commands; the events are recorded by a double, as "reader {deck} {language}" and "speaker {deck}". Each test
// uses a deck of its own, since the app is shared by the fixture. Sam owns every deck.
[TestFixture]
[CancelAfter(60000)]
public class QuestionLanguageSeamTests : ApiTestFixture
{
    private readonly List<IAsyncDisposable> _connections = [];

    protected override Action<IServiceCollection>? ConfigureTestServices => services =>
        services.AddSingleton<RecordingQuestionLanguageEvents>()
            .AddSingleton<IQuestionLanguageEvents>(provider => provider.GetRequiredService<RecordingQuestionLanguageEvents>());

    private RecordingQuestionLanguageEvents Events => Factory.Services.GetRequiredService<RecordingQuestionLanguageEvents>();

    [TearDown]
    public async Task DisconnectAsync()
    {
        foreach (var connection in _connections)
        {
            await connection.DisposeAsync();
        }
        _connections.Clear();
    }

    [Test]
    public async Task ForDeckAsync_WhenScreenCaptionsInJa_ShouldBeJa()
    {
        var deck = await DeckAsync(true, "en", "th", "ja");
        await PutLookAsync(deck, """{ "chrome": { "captionsLanguage": "ja" } }""");

        (await SpeakerLanguageAsync(deck)).ShouldBe("ja");
    }

    [Test]
    public async Task ForDeckAsync_WhenCaptionsAsHeard_ShouldBeThePrimary()
    {
        var deck = await DeckAsync(true, "th", "en", "ja");

        (await SpeakerLanguageAsync(deck)).ShouldBe("th");
    }

    [Test]
    public async Task ForDeckAsync_WhenTranslationsOff_ShouldBeThePrimary()
    {
        var deck = await DeckAsync(false, "th", "en", "ja");
        await PutLookAsync(deck, """{ "chrome": { "captionsLanguage": "ja" } }""");

        (await SpeakerLanguageAsync(deck)).ShouldBe("th");
    }

    [Test]
    public async Task SetLanguage_WhenGuestPicksTh_ShouldTellQuestionLanguageEvents()
    {
        var deck = await DeckAsync(true, "en", "th");
        var code = await GoLiveAsync(deck);
        var guest = await GuestClient.ConnectAsync(Factory);
        _connections.Add(guest);
        await guest.Connection.InvokeAsync<JsonElement>("JoinAudience", code);

        await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", code, "th");

        Events.For(deck).ShouldBe([$"reader {deck} th"]);
    }

    [Test]
    public async Task SetLook_WhenCaptionsLanguageChanges_ShouldTellQuestionLanguageEvents()
    {
        var deck = await DeckAsync(true, "en", "th");

        await PutLookAsync(deck, """{ "chrome": { "captionsLanguage": "th" } }""");

        Events.For(deck).ShouldBe([$"speaker {deck}"]);
    }

    [Test]
    public async Task SetLook_WhenCaptionsLanguageNotInTheChange_ShouldNotTellQuestionLanguageEvents()
    {
        var deck = await DeckAsync(true, "en", "th");

        await PutLookAsync(deck, """{ "chrome": { "captions": true } }""");

        Events.For(deck).ShouldBeEmpty();
    }

    [Test]
    public async Task ChangeTranslations_WhenPrimaryChanges_ShouldTellQuestionLanguageEvents()
    {
        var deck = await DeckAsync(true, "en", "th");

        using var response = await Client.PutAsJsonAsync($"/api/decks/{deck}/translations", new { primary = "ja" });

        response.EnsureSuccessStatusCode();
        Events.For(deck).ShouldBe([$"speaker {deck}"]);
    }

    private async Task<string> DeckAsync(bool enabled, string primary, params string[] languages)
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        await new TranslationRowSeed(Factory.Services).SettingsAsync(deck, enabled, primary, languages);
        return deck;
    }

    private async Task<string> GoLiveAsync(string deck)
    {
        var response = await Client.PostAsync($"/api/decks/{deck}/live", null);
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString()!;
    }

    private async Task PutLookAsync(string deck, string body)
    {
        using var response = await Client.PutAsync($"/api/decks/{deck}/look", new StringContent(body, Encoding.UTF8, "application/json"));
        response.EnsureSuccessStatusCode();
    }

    private async Task<string> SpeakerLanguageAsync(string deck)
    {
        await using var scope = Factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<ISpeakerLanguage>().ForDeckAsync(deck, CancellationToken.None);
    }

    // Records each call with the deck it names. The double is shared by the app, so a test reads only its own deck's.
    private sealed class RecordingQuestionLanguageEvents : IQuestionLanguageEvents
    {
        private readonly CollectedItems<(string Deck, string Call)> _calls = new();

        public IReadOnlyList<string> For(string deckId) => [.. _calls.Items.Where(c => c.Deck == deckId).Select(c => c.Call)];

        public Task ReaderLanguageAsync(string deckId, string language, CancellationToken cancellationToken)
        {
            _calls.Add((deckId, $"reader {deckId} {language}"));
            return Task.CompletedTask;
        }

        public Task SpeakerLanguageChangedAsync(string deckId, CancellationToken cancellationToken)
        {
            _calls.Add((deckId, $"speaker {deckId}"));
            return Task.CompletedTask;
        }
    }
}
