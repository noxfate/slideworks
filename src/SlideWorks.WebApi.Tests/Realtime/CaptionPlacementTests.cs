using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.Core.Captions;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Realtime.Captions;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Realtime;

// Captions fan out to every placed language (SW-944 D21), whether or not the deck has slides in it. The real hub, roster and
// pipeline, with the translator replaced by GatedTranslator; a guest is seated in a language through SetLanguage. Each test
// uses a deck of its own and a target language of its own, since a gate or a failure stays on for the app.
[TestFixture]
[CancelAfter(60000)]
public class CaptionPlacementTests : ApiTestFixture
{
    private readonly List<IAsyncDisposable> _connections = [];

    protected override Action<IServiceCollection>? ConfigureTestServices => services =>
        services.AddSingleton<GatedTranslator>().AddSingleton<ITranslator>(provider => provider.GetRequiredService<GatedTranslator>());

    private GatedTranslator Translator => Factory.Services.GetRequiredService<GatedTranslator>();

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
    public async Task Accept_WhenThaiGuestOnDeckWithoutThaiSlides_ShouldSendThaiFinal()
    {
        var (deck, code) = await LiveDeckAsync(translated: true);
        var thai = await JoinedAsync(code, "th");
        var english = await JoinedAsync(code, null);

        await AcceptAsync(deck, "Slice the action first.");
        var line = await NextCaptionAsync(thai);
        var heard = await NextCaptionAsync(english);

        line.GetProperty("lang").GetString().ShouldBe("th");
        line.GetProperty("text").GetString().ShouldBe("Slice the action first. [th]");
        line.GetProperty("translated").GetBoolean().ShouldBeTrue();
        heard.GetProperty("lang").GetString().ShouldBe("en");
        heard.GetProperty("text").GetString().ShouldBe("Slice the action first.");
    }

    [Test]
    public async Task Accept_WhenTranslationsOffAndGuestReadsJa_ShouldSendJaFinal()
    {
        var (deck, code) = await LiveDeckAsync(translated: false);
        var japanese = await JoinedAsync(code, "ja");

        await AcceptAsync(deck, "Slice the action first.");
        var line = await NextCaptionAsync(japanese);

        line.GetProperty("lang").GetString().ShouldBe("ja");
        line.GetProperty("text").GetString().ShouldBe("Slice the action first. [ja]");
        line.GetProperty("translated").GetBoolean().ShouldBeTrue();
        Translator.Requests.Items.Where(request => request.To == "ja").ShouldAllBe(request => request.Source == TranslationSource.Live);
    }

    [Test]
    public async Task Accept_WhenThaiTranslationFails_ShouldSendHeardToThaiOnly()
    {
        var (deck, code) = await LiveDeckAsync(translated: true);
        var thai = await JoinedAsync(code, "th");
        var japanese = await JoinedAsync(code, "ja");
        var english = await JoinedAsync(code, null);
        Translator.Fail("th", TranslationOutcome.Unreachable);

        try
        {
            await AcceptAsync(deck, "Slice the action first.");
            var failed = await NextCaptionAsync(thai);
            var fine = await NextCaptionAsync(japanese);
            var heard = await NextCaptionAsync(english);

            failed.GetProperty("lang").GetString().ShouldBe("th");
            failed.GetProperty("text").GetString().ShouldBe("Slice the action first.");
            failed.GetProperty("translated").GetBoolean().ShouldBeFalse();
            fine.GetProperty("text").GetString().ShouldBe("Slice the action first. [ja]");
            fine.GetProperty("translated").GetBoolean().ShouldBeTrue();
            heard.GetProperty("lang").GetString().ShouldBe("en");
            heard.GetProperty("translated").GetBoolean().ShouldBeTrue();
        }
        finally
        {
            Translator.Recover("th");
        }
    }

    private async Task<GuestClient> JoinedAsync(string code, string? language)
    {
        var guest = await GuestClient.ConnectAsync(Factory);
        _connections.Add(guest);
        await guest.Connection.InvokeAsync<JsonElement>("JoinAudience", code);
        if (language is not null)
        {
            await guest.Connection.InvokeAsync<JsonElement>("SetLanguage", code, language);
        }
        return guest;
    }

    // A live deck whose captions are live. Translated: translations on, English with Japanese offered and no Thai or Korean.
    private async Task<(string Deck, string Code)> LiveDeckAsync(bool translated)
    {
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam);
        var deck = await DeckSeed.CreateDeckAsync(agent, "Caption placement talk");
        await DeckSeed.AddSlideAsync(agent, deck, "quote", JsonSerializer.Serialize(new { headline = "Slice it", quote = "Ship the smallest thing that works", attribution = "Sam Rivera" }));
        if (translated)
        {
            await new TranslationRowSeed(Factory.Services).SettingsAsync(deck, true, "en", "ja");
        }
        var response = await Client.PostAsync($"/api/decks/{deck}/live", null);
        response.EnsureSuccessStatusCode();
        var code = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString()!;
        await Factory.Services.GetRequiredService<ICaptionsRoom>().SetAsync(deck, new CaptionsRoomState(CaptionsRunState.Live, null, ["en"], false, Guid.NewGuid(), "connection-1", Guid.NewGuid(), "Sam", 0));
        return (deck, code);
    }

    private async Task AcceptAsync(string deck, string text)
    {
        var room = await Factory.Services.GetRequiredService<ICaptionsRoom>().CurrentAsync(deck);
        var segment = new CaptionSegment(40, CaptionKind.Final, "en", 3, 1_700_000_000_000, 120, text, "parakeet", 0.9);
        await Factory.Services.GetRequiredService<ICaptionPipeline>().AcceptAsync(deck, segment, room, CancellationToken.None);
    }

    private static async Task<JsonElement> NextCaptionAsync(GuestClient guest)
    {
        while (true)
        {
            var frame = await guest.NextAudienceAsync();
            if (frame.GetProperty("type").GetString() == "caption")
            {
                return frame;
            }
        }
    }
}
