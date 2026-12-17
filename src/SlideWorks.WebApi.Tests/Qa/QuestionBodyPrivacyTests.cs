using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using SlideWorks.Core.Qa;
using SlideWorks.WebApi.Features.Join;
using SlideWorks.WebApi.Features.Qa.Contracts;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Qa;

// Privacy on the guest's question routes (Q4): another guest's hidden or waiting question, its text, its name and its votes
// are in none of a guest's raw bodies (the GET, a stale vote's 409, the ask's 201), and no body carries any guest's id. The
// question is given a vote count no visible question has, so its votes can be searched for. Rows come from QaRowSeed on
// QaSeed's live deck; the room is FakeAudienceRoom's. Every test seeds a deck of its own and starts a new minute.
[TestFixture]
[CancelAfter(60000)]
public class QuestionBodyPrivacyTests : QaTestFixture
{
    private const string VISIBLE = "How do you split a big change?";

    private const string SECRET = "Is the reorg happening next week?";

    private const string SECRET_NAME = "Avery Quinn";

    private const int SECRET_VOTES = 7;

    private FakeAudienceRoom Rooms => Factory.Services.GetRequiredService<FakeAudienceRoom>();

    protected override void ConfigureQaServices(IServiceCollection services) => FakeAudienceRoom.AddTo(services);

    [SetUp]
    public void NewMinute() => Clock.Advance(TimeSpan.FromMinutes(2));

    [Test]
    public async Task Bodies_WhenAnotherGuestsQuestionIsHidden_ShouldNotContainItsTextNameOrVotes()
    {
        var bodies = await BodiesAsync(QuestionState.Open, hidden: true);

        bodies.Asker.ShouldContain(SECRET);
        bodies.Asker.ShouldContain($"\"votes\":{SECRET_VOTES}");
        bodies.Other[1].Body.ShouldContain(GuestQaErrors.STALE);
        bodies.AskStatus.ShouldBe(HttpStatusCode.Created, bodies.Other[2].Body);
        foreach (var (route, body) in bodies.Other)
        {
            body.ShouldNotContain(SECRET, Case.Insensitive, route);
            body.ShouldNotContain(SECRET_NAME, Case.Insensitive, route);
            body.ShouldNotContain($"\"votes\":{SECRET_VOTES}", Case.Sensitive, route);
            body.ShouldNotContain("hidden", Case.Insensitive, route);
            body.ShouldNotContain(bodies.AskerId, Case.Insensitive, route);
        }
    }

    [Test]
    public async Task Bodies_WhenAnotherGuestsQuestionIsWaiting_ShouldNotContainItsTextNameOrVotes()
    {
        var bodies = await BodiesAsync(QuestionState.Waiting, hidden: false);

        bodies.Asker.ShouldContain(SECRET);
        bodies.Asker.ShouldContain($"\"votes\":{SECRET_VOTES}");
        bodies.Other[1].Body.ShouldContain(GuestQaErrors.STALE);
        bodies.AskStatus.ShouldBe(HttpStatusCode.Created, bodies.Other[2].Body);
        foreach (var (route, body) in bodies.Other)
        {
            body.ShouldNotContain(SECRET, Case.Insensitive, route);
            body.ShouldNotContain(SECRET_NAME, Case.Insensitive, route);
            body.ShouldNotContain($"\"votes\":{SECRET_VOTES}", Case.Sensitive, route);
            body.ShouldNotContain("waiting", Case.Insensitive, route);
            body.ShouldNotContain(bodies.AskerId, Case.Insensitive, route);
        }
    }

    // C8: SentAs is only on the asker's own question. Another guest's Thai question, whose English row is stored, is in the
    // other guest's raw GET and raw stale-vote "current" with no sentAs value, while the asker's own GET carries one.
    [Test]
    public async Task Bodies_WhenAnotherGuestsQuestionHasSpeakerTranslation_ShouldNotCarrySentAsInRawBodies()
    {
        var qa = await SeedQaAsync();
        Rooms.Set(qa.DeckId, new QaRoom(qa.RoundId.ToString(), QaRoomQuestions.Open, true, true, 3));
        await using var asker = await JoinAsync(qa);
        await using var other = await JoinAsync(qa);
        var question = await QaRowSeed.QuestionAsync(qa.RoundId, "แบ่งการเปลี่ยนแปลงอย่างไร", language: "th", guestId: asker.GuestId);
        await QaRowSeed.TranslationAsync(qa.RoundId, question.Position, "en", "How do you split a change?");

        var own = await (await asker.GetQuestionsAsync(qa.Code, "th")).Content.ReadAsStringAsync();
        var get = await (await other.GetQuestionsAsync(qa.Code, "th")).Content.ReadAsStringAsync();
        var stale = await (await other.VoteAsync(qa.Code, new VoteRequest(qa.RoundId.ToString(), [1], 5), "th")).Content.ReadAsStringAsync();

        own.ShouldContain("\"sentAs\":{");
        foreach (var (route, body) in new[] { ("GET", get), ("PUT votes 409", stale) })
        {
            body.ShouldContain("\"sentAs\":null", Case.Sensitive, route);
            body.ShouldNotContain("\"sentAs\":{", Case.Sensitive, route);
            body.ShouldNotContain("How do you split a change?", Case.Sensitive, route);
        }
    }

    // A live deck with one visible question and the asker's secret one in this state, upvoted by SECRET_VOTES guests while
    // it was open; then the asker's GET, the status of another guest's ask, and that guest's raw GET, stale vote and ask
    // bodies, by route.
    private async Task<(string Asker, string AskerId, HttpStatusCode AskStatus, IReadOnlyList<(string Route, string Body)> Other)> BodiesAsync(QuestionState state, bool hidden)
    {
        var qa = await SeedQaAsync();
        Rooms.Set(qa.DeckId, new QaRoom(qa.RoundId.ToString(), QaRoomQuestions.Open, true, true, 3));
        await using var asker = await JoinAsync(qa);
        await using var other = await JoinAsync(qa);
        await QaRowSeed.QuestionAsync(qa.RoundId, VISIBLE);
        await QaRowSeed.QuestionAsync(qa.RoundId, SECRET, state, hidden, guestId: asker.GuestId, name: SECRET_NAME);
        await QaRowSeed.VoteAsync(qa.RoundId, asker.GuestId, 2);
        for (var voter = 1; voter < SECRET_VOTES; voter++)
        {
            await QaRowSeed.VoteAsync(qa.RoundId, GuestCookie.NewId(), 2);
        }

        var askerView = await (await asker.GetQuestionsAsync(qa.Code)).Content.ReadAsStringAsync();
        var get = await (await other.GetQuestionsAsync(qa.Code)).Content.ReadAsStringAsync();
        var stale = await (await other.VoteAsync(qa.Code, new VoteRequest(qa.RoundId.ToString(), [1], 5))).Content.ReadAsStringAsync();
        var asked = await other.AskAsync(qa.Code, new AskRequest("What about tests?", null));
        var ask = await asked.Content.ReadAsStringAsync();
        return (askerView, asker.GuestId, asked.StatusCode, [("GET", get), ("PUT votes 409", stale), ("POST 201", ask)]);
    }

    private async Task<GuestClient> JoinAsync(SeededQa qa)
    {
        var guest = await GuestClient.ConnectAsync(Factory);
        await guest.Connection.InvokeAsync<JsonElement>("JoinAudience", qa.Code);
        return guest;
    }
}
