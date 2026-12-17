using SlideWorks.Core.Translations;

namespace SlideWorks.WebApi.Infrastructure;

// The {lang:uiLanguage} route segment (C10, D28): a catalogue language code in any case ("th", "zh-hant"). Anything else,
// such as a region tag ("en-us") or an unknown code, doesn't match, so the route isn't taken. Registered once in
// RouteOptions.ConstraintMap (Program.cs), so controllers and minimal-API maps both use it.
public sealed class UiLanguageRouteConstraint : IRouteConstraint
{
    public const string NAME = "uiLanguage";

    public bool Match(HttpContext? httpContext, IRouter? route, string routeKey, RouteValueDictionary values, RouteDirection routeDirection)
        => values.TryGetValue(routeKey, out var value) && value is string segment && Find(segment) is not null;

    // The catalogue code for a segment that matched, in the catalogue's case ("zh-hant" is "zh-Hant").
    public static string CodeOf(string segment)
        => Find(segment) ?? throw new ArgumentException($"'{segment}' is not a catalogue language.", nameof(segment));

    public static bool IsCatalogueLanguage(string segment) => Find(segment) is not null;

    private static string? Find(string segment)
        => LanguageCatalogue.All.FirstOrDefault(language => string.Equals(language.Code, segment, StringComparison.OrdinalIgnoreCase))?.Code;
}
