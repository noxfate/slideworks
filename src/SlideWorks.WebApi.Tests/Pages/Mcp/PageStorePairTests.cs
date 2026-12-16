using System.Net.Http.Json;
using System.Text.Json;
using SlideWorks.WebApi.Tests.Decks;
using SlideWorks.WebApi.Tests.Mcp;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Pages.Mcp;

// The real page store written over MCP and read back over HTTP and MCP (SW-1430 C2, C6): the pair that proves both sides use
// one store, not a stub and a fake.
[TestFixture]
[CancelAfter(60000)]
public class PageStorePairTests : ApiTestFixture
{
    [Test]
    public async Task PageStore_WhenWrittenOverMcp_ShouldReadTheSameOverHttpAndMcp()
    {
        var shortName = "t" + Guid.NewGuid().ToString("N")[..13];
        await using var agent = await McpTestClient.ConnectAsAsync(Factory, TestUser.Sam, "Claude");
        var token = agent.Tokens.AccessToken;

        var created = Structured(await McpWire.CallToolAsync(Factory, token, "create_page",
            $$"""{"name":"Pair page","shortName":"{{shortName}}","purpose":"Pair test purpose","text":"Pair text."}"""));
        var id = created.GetProperty("page").GetProperty("id").GetString()!;
        created.GetProperty("page").GetProperty("visibility").GetString().ShouldBe("private");
        created.GetProperty("revision").GetInt64().ShouldBe(1);

        var updated = Structured(await McpWire.CallToolAsync(Factory, token, "update_page",
            $$"""{"page":"{{id}}","text":"Changed text.","visibility":"public","revision":1}"""));
        updated.GetProperty("page").GetProperty("visibility").GetString().ShouldBe("public");
        updated.GetProperty("revision").GetInt64().ShouldBe(2);

        var http = await Client.GetFromJsonAsync<JsonElement>($"/api/pages/{id}");
        http.GetProperty("text").GetString().ShouldBe("Changed text.");
        http.GetProperty("visibility").GetString().ShouldBe("public");
        http.GetProperty("revision").GetInt64().ShouldBe(2);
        http.GetProperty("lastEdit").GetString().ShouldBe($"just now, Claude via MCP");
        var listed = (await Client.GetFromJsonAsync<JsonElement>($"/api/pages?q={shortName}")).GetProperty("pages").EnumerateArray().Single();
        listed.GetProperty("id").GetString().ShouldBe(id);
        listed.GetProperty("length").GetInt32().ShouldBe("Changed text.".Length);
        using var alex = ClientFor(TestUser.Alex);
        (await alex.GetFromJsonAsync<JsonElement>($"/api/pages/{id}")).GetProperty("owner").GetString().ShouldBe(TestUser.Sam.Name);

        var read = Structured(await McpWire.CallToolAsync(Factory, token, "get_page", $$"""{"page":"{{shortName}}"}""")).GetProperty("page");
        read.GetProperty("id").GetString().ShouldBe(id);
        read.GetProperty("text").GetString().ShouldBe("Changed text.");
        read.GetProperty("revision").GetInt64().ShouldBe(2);
        var list = Structured(await McpWire.CallToolAsync(Factory, token, "list_pages", $$"""{"query":"{{shortName}}"}"""));
        list.GetProperty("pages").EnumerateArray().Single().GetProperty("id").GetString().ShouldBe(id);
    }

    private static JsonElement Structured(JsonElement result)
    {
        (result.TryGetProperty("isError", out var flag) && flag.GetBoolean()).ShouldBeFalse(result.GetRawText());
        return result.GetProperty("structuredContent");
    }
}
