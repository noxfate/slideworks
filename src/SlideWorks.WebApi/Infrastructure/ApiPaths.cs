namespace SlideWorks.WebApi.Infrastructure;

// What counts as an API path (D28): /api/..., or /{catalogue language}/api/... with the language in any case. Also the one
// place a leading language segment is stripped from a path. The guards that
// protect every API route (CrossSiteWriteGuard, the request-body limit) ask here, so a language-prefixed route is covered
// exactly like its unprefixed twin. A first segment that isn't a catalogue language ("/xx/api/...") is not an API path.
public static class ApiPaths
{
    private static readonly PathString API = new("/api");

    // The path without one leading catalogue language segment, compared case-insensitively: "/th/api/join" is "/api/join",
    // "/zh-hant/j/482913" is "/j/482913", "/th/482913" is "/482913". A first segment that is not a catalogue code leaves the
    // path as it is, so "/xx/api/join" and "/xx/482913" stay as they are. The one implementation behind the API guards, the
    // proxy sign-in skips and the join host's served paths.
    public static PathString WithoutLanguage(PathString path)
    {
        var value = path.Value;
        if (string.IsNullOrEmpty(value) || value[0] != '/')
        {
            return path;
        }
        var end = value.IndexOf('/', 1);
        var segment = end < 0 ? value[1..] : value[1..end];
        if (!UiLanguageRouteConstraint.IsCatalogueLanguage(segment))
        {
            return path;
        }
        return new PathString(end < 0 ? "/" : value[end..]);
    }

    // True for /api, /api/..., /{lang}/api and /{lang}/api/....
    public static bool IsApi(PathString path) => WithoutLanguage(path).StartsWithSegments(API);
}
