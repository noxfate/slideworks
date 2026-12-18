using System.Net;
using System.Net.Http.Json;
using SlideWorks.WebApi.Tests.Dtos;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.LiveSpeech.TranslationLog;

// Who may call the admin log's five routes (C4): an approved admin only.
[TestFixture]
public class TranslationLogAccessTests : ApiTestFixture
{
    private static readonly string RUN = Guid.NewGuid().ToString();

    public static IEnumerable<TestCaseData> Routes()
    {
        yield return new TestCaseData("GET", "/api/admin/translation-log");
        yield return new TestCaseData("GET", $"/api/admin/translation-log/{RUN}");
        yield return new TestCaseData("GET", $"/api/admin/translation-log/{RUN}/export?format=csv");
        yield return new TestCaseData("POST", $"/api/admin/translation-log/{RUN}/clear");
        yield return new TestCaseData("POST", "/api/admin/translation-log/clear");
    }

    private static HttpRequestMessage Request(string method, string path) => new(new HttpMethod(method), path);

    [TestCaseSource(nameof(Routes))]
    public async Task AdminRoutes_WhenAnonymous_ShouldAnswer401(string method, string path)
    {
        using var anonymous = ClientFor(TestUser.Anonymous);

        using var response = await anonymous.SendAsync(Request(method, path));

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [TestCaseSource(nameof(Routes))]
    public async Task AdminRoutes_WhenNonAdmin_ShouldAnswer403(string method, string path)
    {
        using var response = await Client.SendAsync(Request(method, path));

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
    }

    [TestCaseSource(nameof(Routes))]
    public async Task AdminRoutes_WhenPending_ShouldAnswer403PendingApproval(string method, string path)
    {
        using var pending = ClientFor(TestUser.NewPending());

        using var response = await pending.SendAsync(Request(method, path));

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
        (await response.Content.ReadFromJsonAsync<ErrorDto>())!.Error.ShouldBe("pending_approval");
    }
}
