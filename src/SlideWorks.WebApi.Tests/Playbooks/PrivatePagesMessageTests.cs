using SlideWorks.WebApi.Features.Playbooks;

namespace SlideWorks.WebApi.Tests.Playbooks;

[TestFixture]
public class PrivatePagesMessageTests
{
    [Test]
    public void From_WhenOnePage_ShouldNameItInTheSingularSentence()
    {
        PrivatePagesMessage.From(["Stakeholder voice"]).ShouldBe(
            "It uses 1 private page, Stakeholder voice. A public playbook can only use public pages, or people who run it would get text they can't see.");
    }

    [Test]
    public void From_WhenThreePages_ShouldCountAndListThem()
    {
        PrivatePagesMessage.From(["A", "B", "C"]).ShouldBe(
            "It uses 3 private pages: A, B, C. A public playbook can only use public pages, or people who run it would get text they can't see.");
    }
}
