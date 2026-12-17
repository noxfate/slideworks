namespace SlideWorks.WebApi.Infrastructure;

// What counts as an API path (D28): /api/..., or /{catalogue language}/api/... with the language in any case. The guards that
// protect every API route (CrossSiteWriteGuard, the request-body limit) ask here, so a language-prefixed route is covered
// exactly like its unprefixed twin. A first segment that isn't a catalogue language ("/xx/api/...") is not an API path.
public static class ApiPaths
{
    private static readonly PathString API = new("/api");

    // The path with its language segment taken off, when it has one. "/th/api/join" is "/api/join"; "/api/join" is itself.
    // Anything else, including "/th/other", comes back unchanged.
    public static PathString WithoutLanguage(PathString path)
    {
        var value = path.Value;
        if (string.IsNullOrEmpty(value) || value.Length < 2)
        {
            return path;
        }
        var end = value.IndexOf('/', 1);
        if (end < 0 || !UiLanguageRouteConstraint.IsCatalogueLanguage(value[1..end]))
        {
            return path;
        }
        var rest = new PathString(value[end..]);
        return rest.StartsWithSegments(API) ? rest : path;
    }

    // True for /api, /api/..., /{lang}/api and /{lang}/api/....
    public static bool IsApi(PathString path) => WithoutLanguage(path).StartsWithSegments(API);
}
