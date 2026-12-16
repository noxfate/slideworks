using SlideWorks.WebApi.Features.Pages;

namespace SlideWorks.WebApi.Tests.Pages;

[TestFixture]
public class PageValidationTests
{
    [Test]
    public void PageValidation_WhenEverythingFits_ShouldPass()
    {
        Should.NotThrow(() => PageValidation.Check("Name", "ab", "Purpose", "Some text."));
    }

    [Test]
    public void PageValidation_WhenTextExactly50000_ShouldPass()
    {
        Should.NotThrow(() => PageValidation.Check("Name", "ab", "Purpose", new string('t', 50_000)));
    }

    [Test]
    public void PageValidation_WhenTextOver50000_ShouldNameTheLength()
    {
        var error = Should.Throw<PageRefusedException>(() => PageValidation.Check("Name", "ab", "Purpose", new string('t', 50_001)));

        error.Code.ShouldBe("text_invalid");
        error.Field.ShouldBe("text");
        error.Message.ShouldBe("The text is 50,001 characters. The limit is 50,000.");
    }

    [TestCase("")]
    [TestCase("  \n ")]
    public void PageValidation_WhenTextBlank_ShouldRefuseTextInvalid(string text)
    {
        var error = Should.Throw<PageRefusedException>(() => PageValidation.Check("Name", "ab", "Purpose", text));

        error.Code.ShouldBe("text_invalid");
        error.Message.ShouldBe("The text is empty.");
    }

    [TestCase("")]
    [TestCase("   ")]
    public void PageValidation_WhenNameBlank_ShouldRefuseNameInvalid(string name)
    {
        var error = Should.Throw<PageRefusedException>(() => PageValidation.Check(name, "ab", "Purpose", "Text"));

        error.Code.ShouldBe("name_invalid");
        error.Field.ShouldBe("name");
        error.Message.ShouldBe("Give the page a name of up to 80 characters.");
    }

    [Test]
    public void PageValidation_WhenNameOver80_ShouldRefuseNameInvalid()
    {
        Should.Throw<PageRefusedException>(() => PageValidation.Check(new string('n', 81), "ab", "Purpose", "Text")).Code.ShouldBe("name_invalid");
    }

    [TestCase("a")]
    [TestCase("-ab")]
    [TestCase("ab-")]
    [TestCase("Ab")]
    [TestCase("a b")]
    public void PageValidation_WhenShortNameBad_ShouldRefuseShortNameInvalid(string shortName)
    {
        var error = Should.Throw<PageRefusedException>(() => PageValidation.Check("Name", shortName, "Purpose", "Text"));

        error.Code.ShouldBe("short_name_invalid");
        error.Field.ShouldBe("shortName");
        error.Message.ShouldBe("Short names use lowercase letters, digits and hyphens, 2 to 40 characters.");
    }

    [Test]
    public void PageValidation_WhenShortNameExactly40_ShouldPass()
    {
        Should.NotThrow(() => PageValidation.Check("Name", new string('a', 40), "Purpose", "Text"));
    }

    [Test]
    public void PageValidation_WhenShortNameIs41_ShouldRefuseShortNameInvalid()
    {
        var error = Should.Throw<PageRefusedException>(() => PageValidation.Check("Name", new string('a', 41), "Purpose", "Text"));

        error.Code.ShouldBe("short_name_invalid");
        error.Field.ShouldBe("shortName");
    }

    [TestCase("")]
    [TestCase(" ")]
    public void PageValidation_WhenPurposeBlank_ShouldRefusePurposeInvalid(string purpose)
    {
        var error = Should.Throw<PageRefusedException>(() => PageValidation.Check("Name", "ab", purpose, "Text"));

        error.Code.ShouldBe("purpose_invalid");
        error.Field.ShouldBe("purpose");
        error.Message.ShouldBe("Say what it is for in up to 160 characters.");
    }

    [Test]
    public void PageValidation_WhenPurposeOver160_ShouldRefusePurposeInvalid()
    {
        Should.Throw<PageRefusedException>(() => PageValidation.Check("Name", "ab", new string('p', 161), "Text")).Code.ShouldBe("purpose_invalid");
    }
}
