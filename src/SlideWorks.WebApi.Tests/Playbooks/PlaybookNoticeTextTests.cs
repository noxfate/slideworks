using SlideWorks.WebApi.Features.Playbooks;

namespace SlideWorks.WebApi.Tests.Playbooks;

[TestFixture]
public class PlaybookNoticeTextTests
{
    [Test]
    public void Notice_WhenLinkAndNamedRows_ShouldWordBothLines()
    {
        var lines = PlaybookNoticeText.Lines([new PlaybookNoticeRow("Sprint review", "Link", 0), new PlaybookNoticeRow("Workshop", "Named", 3)]);

        lines.ShouldBe([
            "Sharing for playbooks is now Private or Public.",
            "Sprint review was shared by link, so it's Public now.",
            "Workshop was shared with 3 named people, so it's Private now. Make it Public if they still need it.",
        ]);
    }

    [Test]
    public void Notice_WhenOnePerson_ShouldSayPerson()
    {
        var lines = PlaybookNoticeText.Lines([new PlaybookNoticeRow("Workshop", "Named", 1)]);

        lines[1].ShouldBe("Workshop was shared with 1 named person, so it's Private now. Make it Public if they still need it.");
    }

    [Test]
    public void Notice_WhenNoRows_ShouldBeEmpty()
    {
        PlaybookNoticeText.Lines([]).ShouldBeEmpty();
    }
}
