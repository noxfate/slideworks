using System.Net.Http.Json;
using System.Text.Json;
using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Playbooks;

// The pair test of the parts seam (SW-1430 C3): parts saved through PUT /api/playbooks/{id}, then the editor route and the
// joined route, both on the real parts store, agree on the same parts for each reader.
[TestFixture]
public class PlaybookJoinedPairTests : ApiTestFixture
{
    [Test]
    public async Task EditorAndJoined_WhenPartsSaved_ShouldAgreeForEveryReader()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var mine = await PageRowSeed.PageAsync(Factory, TestUser.Sam, "pair-mine-" + suffix, name: "Pair mine", text: "Sam's page text.", visibility: Visibility.Public);
        var theirs = await PageRowSeed.PageAsync(Factory, TestUser.Mira, "pair-theirs-" + suffix, name: "Pair theirs", text: "Mira's page text.", visibility: Visibility.Public);
        var id = await PlaybookRowSeed.PlaybookAsync(Factory, TestUser.Sam, "pair-" + suffix, prompt: "The playbook's own text.", visibility: Visibility.Public);
        var body = new
        {
            name = "Pair", shortName = "pair-" + suffix, purpose = "p", template = (string?)null, prompt = "The playbook's own text.", inputs = Array.Empty<object>(),
            revision = 1, parts = new object[] { new { kind = "page", pageId = mine }, new { kind = "prompt" }, new { kind = "page", pageId = theirs } },
        };
        using var save = await Client.PutAsJsonAsync($"/api/playbooks/{id}", body);
        save.EnsureSuccessStatusCode();
        await AssertAgreeAsync(TestUser.Sam, id, expectedMissing: 0);
        await AssertAgreeAsync(TestUser.Alex, id, expectedMissing: 0);

        await PageRowSeed.VisibilityAsync(Factory, theirs, Visibility.Private);

        await AssertAgreeAsync(TestUser.Sam, id, expectedMissing: 1);
        await AssertAgreeAsync(TestUser.Alex, id, expectedMissing: 1);
        await AssertAgreeAsync(TestUser.Mira, id, expectedMissing: 0);
        (await RefusedReaderAsync(id)).ShouldBeFalse();
    }

    private async Task<bool> RefusedReaderAsync(string id)
    {
        using var client = ClientFor(TestUser.Alex);
        using var response = await client.GetAsync($"/api/playbooks/{id}/joined");
        return !response.IsSuccessStatusCode;
    }

    private async Task AssertAgreeAsync(TestUser reader, string id, int expectedMissing)
    {
        using var client = ClientFor(reader);
        var editor = await client.GetFromJsonAsync<JsonElement>($"/api/playbooks/{id}");
        var joined = await client.GetFromJsonAsync<JsonElement>($"/api/playbooks/{id}/joined");

        var parts = editor.GetProperty("parts").EnumerateArray().ToList();
        parts.Count.ShouldBe(3);
        var missing = parts.Count(p => p.GetProperty("missing").ValueKind == JsonValueKind.Object);
        missing.ShouldBe(expectedMissing);
        joined.GetProperty("missing").GetInt32().ShouldBe(missing);
        joined.GetProperty("parts").GetInt32().ShouldBe(parts.Count);
        var text = joined.GetProperty("text").GetString();
        text.ShouldNotBeNull();
        joined.GetProperty("length").GetInt32().ShouldBe(text.Length);
        text.ShouldContain("Sam's page text.");
        text.ShouldContain("The playbook's own text.");
        text.Contains("Mira's page text.", StringComparison.Ordinal).ShouldBe(missing == 0);
        parts.Where(p => p.GetProperty("kind").GetString() == "page" && p.GetProperty("missing").ValueKind == JsonValueKind.Null)
            .ShouldAllBe(p => text.Contains($"page {p.GetProperty("shortName").GetString()}", StringComparison.Ordinal));
    }
}
