using System.Globalization;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Time.Testing;
using SlideWorks.Core.Captions;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Features.Live;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Realtime;
using SlideWorks.WebApi.Realtime.Captions;
using SlideWorks.WebApi.Tests.LiveState;
using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Realtime;

// What the caption pipeline tells ICaptionRecords for the translation log (SW-1462 C1b, D3, D6): the text each final first went
// out with (SentAsync) and the text of a sent late-cleanup revision (RevisedAsync). The same fakes as CaptionPipelineTests.
// A test that checks nothing was recorded first sends a later final and waits for its record: the pipeline takes finals in
// order, so the earlier line has decided by then.
[TestFixture]
[CancelAfter(20000)]
public class CaptionLogPipelineTests
{
    private const string DECK = "deck-1";

    private readonly Guid _run = Guid.NewGuid();
    private CaptionSink _sink = null!;
    private FakeReadingRoster _roster = null!;
    private GatedTranslator _translator = null!;
    private RecordingCaptionRecords _records = null!;
    private FakeCaptionCleaner _cleaner = null!;
    private FakeDeckCorrections _corrections = null!;
    private FakeTimeProvider _clock = null!;
    private CaptionsRig _rig = null!;
    private CaptionsRoom _room = null!;
    private TranslatingCaptionPipeline _pipeline = null!;
    private IServiceProvider _services = null!;

    [SetUp]
    public async Task CreatePipelineAsync()
    {
        _sink = new CaptionSink();
        _roster = new FakeReadingRoster();
        _translator = new GatedTranslator();
        _records = new RecordingCaptionRecords();
        _cleaner = new FakeCaptionCleaner { Enabled = false };
        _corrections = new FakeDeckCorrections();
        _clock = new FakeTimeProvider();
        _rig = new CaptionsRig(_clock);
        _room = _rig.Room;
        _services = new DefaultServiceProviderFactory().CreateServiceProvider(new ServiceCollection()
            .AddSingleton<ITranslator>(_translator)
            .AddSingleton<ICaptionRecords>(_records)
            .AddSingleton<ICaptionContextBuilder>(new RecordingCaptionContext())
            .AddSingleton<IScreenCaptions>(new FakeScreenCaptions())
            .AddSingleton<ICaptionDebug>(new FakeCaptionDebug()));
        _pipeline = new TranslatingCaptionPipeline(_sink, _roster, _room, _services.GetRequiredService<IServiceScopeFactory>(), _clock, _corrections,
            _cleaner, Settings(), Partials(), new RecordingCaptionHistory(), new SignallingCaptionsDeckGate(_rig.Gate), _rig.Signals,
            new CollectedLogger<TranslatingCaptionPipeline>());
        await GoAsync(_run);
    }

    [TearDown]
    public void DisposePipeline()
    {
        _pipeline.Dispose();
        _rig.Dispose();
        (_services as IDisposable)?.Dispose();
    }

    [Test]
    public async Task Final_WhenCleaned_ShouldRecordSentText()
    {
        _cleaner.Enabled = true;
        _cleaner.Reply(CleanupOutcome.Cleaned, "  Slice the action first, please.  ");

        await AcceptAsync(Segment(40, CaptionKind.Final, "Slice the action first."));
        await _records.Sent.WhenAsync(rows => rows.Count == 1);
        await _sink.Lines.WhenAsync(lines => lines.Count == 2);

        _records.Sent.Items.Single().ShouldBe((LineOf(40), "Slice the action first, please."));
        _sink.Lines.Items.ShouldAllBe(line => line.Text == "Slice the action first, please.");
    }

    [Test]
    public async Task Final_WhenCleanerOff_ShouldRecordCorrectedTextAsSent()
    {
        _corrections.List = [new DeckCorrection("cube", "kube")];

        await AcceptAsync(Segment(40, CaptionKind.Final, "We use cube today."));
        await _records.Sent.WhenAsync(rows => rows.Count == 1);

        _records.Sent.Items.Single().ShouldBe((LineOf(40), "We use kube today."));
    }

    [TestCase(CleanupOutcome.Empty, "")]
    [TestCase(CleanupOutcome.Cleaned, "   ")]
    public async Task Final_WhenDroppedByCleanup_ShouldRecordNoSentText(CleanupOutcome outcome, string text)
    {
        _cleaner.Enabled = true;
        _cleaner.Reply(outcome, text);

        await AcceptAsync(Segment(40, CaptionKind.Final, "Um."));
        await _records.Cleanups.WhenAsync(rows => rows.Count == 1);
        _cleaner.Enabled = false;
        await AcceptAsync(Segment(41, CaptionKind.Final, "Next."));
        await _records.Sent.WhenAsync(rows => rows.Any(row => row.Text == "Next."));

        _records.Sent.Items.Single().ShouldBe((LineOf(41), "Next."));
    }

    // Adversarial: the run changes while the final's cleanup is awaited.
    [Test]
    public async Task Final_WhenRunEndedBeforeSend_ShouldRecordNoSentText()
    {
        _cleaner.Enabled = true;
        _cleaner.Hold();

        await AcceptAsync(Segment(40, CaptionKind.Final, "Old run words."));
        await _cleaner.Requests.WhenAsync(requests => requests.Count == 1);
        await GoAsync(Guid.NewGuid());
        _clock.Advance(TimeSpan.FromMilliseconds(800));
        await _records.Cleanups.WhenAsync(rows => rows.Count == 1);
        _cleaner.Enabled = false;
        await AcceptAsync(Segment(5, CaptionKind.Final, "New run words."));
        await _records.Sent.WhenAsync(rows => rows.Any(row => row.Text == "New run words."));

        _records.Sent.Items.Single().ShouldBe((LineOf(5), "New run words."));
        _sink.Lines.Items.ShouldAllBe(line => line.Seq == 5);
    }

    [Test]
    public async Task Final_WhenLineStoreFailed_ShouldRecordNoSentText()
    {
        _records.FailLines = true;

        await AcceptAsync(Segment(40, CaptionKind.Final, "Slice the action first."));
        await _sink.Lines.WhenAsync(lines => lines.Count == 2);

        _records.Lines.Items.Single().LineId.ShouldBe(Guid.Empty);
        _records.Sent.Items.ShouldBeEmpty();
    }

    // The record call is off the group tails: a held translation holds back its group's send, not the record.
    [Test]
    public async Task Final_WhenTranslationHeld_ShouldRecordSentTextBeforeTheHeldGroupSends()
    {
        _roster.Set(DECK, "th");
        _translator.Hold("th");

        await AcceptAsync(Segment(40, CaptionKind.Final, "Slice the action first."));
        await _translator.WhenCalled("th", 1);
        await _records.Sent.WhenAsync(rows => rows.Count == 1);

        _records.Sent.Items.Single().ShouldBe((LineOf(40), "Slice the action first."));
        _sink.Lines.Items.ShouldNotContain(line => line.Group == AudienceSlideGroups.Name(DECK, "th"));
        _translator.ReleaseCall("th", 0);
        await _sink.Lines.WhenAsync(lines => lines.Count == 3);
    }

    [Test]
    public async Task LateCleanup_WhenRevisionSent_ShouldRecordRevisedTextAndNoNewDelivery()
    {
        _cleaner.Enabled = true;
        _roster.Set(DECK, "th");
        _cleaner.Reply(CleanupOutcome.Cleaned, "  Slice the action first, please.  ");
        _cleaner.Hold();

        await AcceptAsync(Segment(40, CaptionKind.Final, "Slice the action first."));
        await _cleaner.Requests.WhenAsync(requests => requests.Count == 1);
        _clock.Advance(TimeSpan.FromMilliseconds(800));
        await _sink.Lines.WhenAsync(lines => lines.Count == 3);
        await _records.Deliveries.WhenAsync(rows => rows.Count == 2);
        _cleaner.Release(0);
        await _records.Revised.WhenAsync(rows => rows.Count == 1);
        await _sink.Lines.WhenAsync(lines => lines.Count == 6);

        var line = LineOf(40);
        _records.Sent.Items.Single().ShouldBe((line, "Slice the action first."));
        _records.Revised.Items.Single().ShouldBe((line, "Slice the action first, please."));
        _sink.Lines.Items.Single(sent => sent.Revision == 1 && sent.Group == AudienceSlideGroups.Name(DECK, "en")).Text.ShouldBe("Slice the action first, please.");
        _records.Deliveries.Items.Count.ShouldBe(2);
        _records.Deliveries.Items.Single(row => row.Lang == "en").Text.ShouldBe("Slice the action first.");
    }

    [Test]
    public async Task LateCleanup_WhenRevisionSameAsSent_ShouldRecordNoRevisedText()
    {
        _cleaner.Enabled = true;
        _cleaner.InlineRelease = true;
        _cleaner.Reply(CleanupOutcome.Cleaned, "  Slice the action first.  ");
        _cleaner.Hold();

        await AcceptAsync(Segment(40, CaptionKind.Final, "Slice the action first."));
        await _cleaner.Requests.WhenAsync(requests => requests.Count == 1);
        _clock.Advance(TimeSpan.FromMilliseconds(800));
        await _sink.Lines.WhenAsync(lines => lines.Count == 2);
        _cleaner.Release(0);
        _cleaner.Enabled = false;
        await AcceptAsync(Segment(41, CaptionKind.Final, "Next."));
        await _sink.Lines.WhenAsync(lines => lines.Count == 4);

        _records.Revised.Items.ShouldBeEmpty();
        _records.Sent.Items.Select(row => row.Text).ShouldBe(["Slice the action first.", "Next."]);
    }

    // Adversarial: the next final arrives while the revision is in flight. Seq order per group holds, as in
    // CaptionPipelineTests.Accept_WhenLateRevisionAndNextFinalShareAGroup_ShouldKeepTheGroupsChainOrder.
    [Test]
    public async Task LateCleanup_WhenNextFinalArrivesDuringRevision_ShouldRecordEachTextAndKeepTheGroupsOrder()
    {
        _cleaner.Enabled = true;
        _roster.Set(DECK, "th");
        _cleaner.Reply(CleanupOutcome.Cleaned, "First, please.");
        _cleaner.Hold();
        _translator.Hold("th");
        var thai = AudienceSlideGroups.Name(DECK, "th");

        await AcceptAsync(Segment(40, CaptionKind.Final, "First."));
        await _cleaner.Requests.WhenAsync(requests => requests.Count == 1);
        _clock.Advance(TimeSpan.FromMilliseconds(800));
        await _translator.WhenCalled("th", 1);
        _translator.ReleaseCall("th", 0);
        await _sink.Lines.WhenAsync(lines => lines.Any(line => line.Group == thai));
        await AcceptAsync(Segment(41, CaptionKind.Final, "Second."));
        await _cleaner.Requests.WhenAsync(requests => requests.Count == 2);
        _cleaner.Release(1);
        await _translator.WhenCalled("th", 2);
        _cleaner.Release(0);
        await _translator.WhenCalled("th", 3);
        await _records.Revised.WhenAsync(rows => rows.Count == 1);
        _translator.ReleaseCall("th", 2);
        _translator.ReleaseCall("th", 1);
        await _sink.Lines.WhenAsync(lines => lines.Count(line => line.Group == thai) == 3);

        _sink.Lines.Items.Where(line => line.Group == thai).Select(line => (line.Seq, line.Revision)).ShouldBe([(40, 0), (41, 0), (40, 1)]);
        _records.Sent.Items.ShouldBe([(LineOf(40), "First."), (LineOf(41), "First, please.")]);
        _records.Revised.Items.Single().ShouldBe((LineOf(40), "First, please."));
    }

    [Test]
    public async Task Partial_WhenTranslated_ShouldRecordNothing()
    {
        _roster.Set(DECK, "th");

        await AcceptAsync(Segment(40, CaptionKind.Partial, "Slice the"));
        await _sink.Lines.WhenAsync(lines => lines.Any(line => line.Kind == CaptionKind.Partial && line.Lang == "th" && line.Translated));
        await AcceptAsync(Segment(41, CaptionKind.Final, "Slice the action first."));
        await _records.Deliveries.WhenAsync(rows => rows.Count == 2);
        await _records.Sent.WhenAsync(rows => rows.Count == 1);

        var line = LineOf(41);
        _records.Lines.Items.Single().Seq.ShouldBe(41);
        _records.Sent.Items.Single().ShouldBe((line, "Slice the action first."));
        _records.Deliveries.Items.ShouldAllBe(row => row.LineId == line);
        _records.Revised.Items.ShouldBeEmpty();
    }

    private Guid LineOf(long seq) => _records.Lines.Items.Single(line => line.Seq == seq).LineId;

    private static PartialTranslationSettings Partials()
        => new(new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Captions:PartialTranslation:IntervalMs"] = PartialTranslationSettings.DEFAULT_INTERVAL_MS.ToString(CultureInfo.InvariantCulture) }).Build());

    private static CleanupSettings Settings()
        => new(new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?> { ["Captions:Cleanup:TimeoutMs"] = "800" }).Build());

    private async ValueTask AcceptAsync(CaptionSegment segment) => await _pipeline.AcceptAsync(DECK, segment, await _room.CurrentAsync(DECK), CancellationToken.None);

    private Task<CaptionsRoomState> GoAsync(Guid run)
        => _room.SetAsync(DECK, new CaptionsRoomState(CaptionsRunState.Live, null, ["en"], false, run, "connection-1", Guid.NewGuid(), "Sam", 0));

    private static CaptionSegment Segment(long seq, CaptionKind kind, string text)
        => new(seq, kind, "en", 3, 1_700_000_000_000, 120, text, "parakeet", 0.9);
}
