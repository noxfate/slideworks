using SlideWorks.WebApi.Tests.Support;

namespace SlideWorks.WebApi.Tests.Realtime;

// The log calls on ICaptionRecords (SW-1462 C1b), as the recording fake collects them. The real writes are tested with CaptionRecords.
[TestFixture]
public class CaptionRecordsSeamTests
{
    [Test]
    public async Task RecordingCaptionRecords_WhenSentAndRevised_ShouldCollectBoth()
    {
        var records = new RecordingCaptionRecords();
        var lineId = Guid.NewGuid();

        await records.SentAsync(lineId, "first text", CancellationToken.None);
        await records.RevisedAsync(lineId, "revised text", CancellationToken.None);

        records.Sent.Items.ShouldBe([(lineId, "first text")]);
        records.Revised.Items.ShouldBe([(lineId, "revised text")]);
    }
}
