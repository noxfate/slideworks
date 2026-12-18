using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using SlideWorks.WebApi.Tests.Sharing;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// GET /api/decks/{id}/captions/log over the real switch (C3). Ada, the admin, flips it; Sam presents.
[TestFixture]
public class CaptionsLogStatusRealTests : ApiTestFixture
{
    private async Task SetSwitchAsync(bool on)
    {
        using var admin = ClientFor(TestUser.Ada);
        using var response = await admin.PutAsJsonAsync("/api/admin/translations/log", new { on });
        response.EnsureSuccessStatusCode();
    }

    private static async Task<bool> LoggingAsync(HttpResponseMessage response)
    {
        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("logging").GetBoolean();
    }

    [Test]
    public async Task CaptionsLogStatus_WhenSwitchOn_ShouldAnswerLoggingTrue()
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        await SetSwitchAsync(true);

        using var response = await Client.GetAsync($"/api/decks/{deck}/captions/log");

        (await LoggingAsync(response)).ShouldBeTrue();
    }

    [Test]
    public async Task CaptionsLogStatus_WhenSwitchOff_ShouldAnswerLoggingFalse()
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        await SetSwitchAsync(true);
        await SetSwitchAsync(false);

        using var response = await Client.GetAsync($"/api/decks/{deck}/captions/log");

        (await LoggingAsync(response)).ShouldBeFalse();
    }

    [Test]
    public async Task CaptionsLogStatus_WhenDeviceBearer_ShouldAnswer()
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        await SetSwitchAsync(true);
        var (_, secret) = await new DeviceSessionRowSeed(Factory.Services).CreateAsync(TestUser.Sam);
        using var phone = Factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        phone.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", secret);

        using var response = await phone.GetAsync($"/api/decks/{deck}/captions/log");

        (await LoggingAsync(response)).ShouldBeTrue();
    }

    [Test]
    public async Task CaptionsLogStatus_WhenNotPresenterAndSwitchOn_ShouldAnswer404NotTheStatus()
    {
        var deck = await SharingApi.CreateDeckAsync(Client);
        await SetSwitchAsync(true);
        using var stranger = ClientFor(TestUser.NewApproved());

        using var response = await stranger.GetAsync($"/api/decks/{deck}/captions/log");

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }
}
