using Microsoft.AspNetCore.Routing;
using SlideWorks.Core.Translations;
using SlideWorks.WebApi.Infrastructure;

namespace SlideWorks.WebApi.Tests.Join;

// The {lang:uiLanguage} route segment (C10, D28): a catalogue language code in any case, nothing else.
[TestFixture]
public class UiLanguageRouteConstraintTests
{
    private static readonly string[] _codes = [.. LanguageCatalogue.All.Select(l => l.Code)];

    [Test]
    public void Match_WhenCatalogueCodeInAnyCase_ShouldMatch()
    {
        _codes.Length.ShouldBe(16);
        foreach (var code in _codes)
        {
            Matches(code).ShouldBeTrue(code);
            Matches(code.ToLowerInvariant()).ShouldBeTrue(code.ToLowerInvariant());
            Matches(code.ToUpperInvariant()).ShouldBeTrue(code.ToUpperInvariant());
        }
    }

    [TestCase("en-us")]
    [TestCase("xx")]
    [TestCase("")]
    [TestCase("english")]
    [TestCase("x-pseudo")]
    public void Match_WhenRegionTagOrUnknown_ShouldNotMatch(string segment)
    {
        Matches(segment).ShouldBeFalse();
    }

    [Test]
    public void Match_WhenNoValueForTheKey_ShouldNotMatch()
    {
        new UiLanguageRouteConstraint().Match(null, null, "lang", [], RouteDirection.IncomingRequest).ShouldBeFalse();
    }

    [Test]
    public void CodeOf_WhenZhHans_ShouldBeZhHans()
    {
        UiLanguageRouteConstraint.CodeOf("zh-hans").ShouldBe("zh-Hans");
        UiLanguageRouteConstraint.CodeOf("ZH-HANT").ShouldBe("zh-Hant");
    }

    [Test]
    public void CodeOf_WhenYue_ShouldStayYue()
    {
        UiLanguageRouteConstraint.CodeOf("YUE").ShouldBe("yue");
    }

    private static bool Matches(string segment)
        => new UiLanguageRouteConstraint().Match(null, null, "lang", new RouteValueDictionary { ["lang"] = segment }, RouteDirection.IncomingRequest);
}
