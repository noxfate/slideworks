using SlideWorks.WebApi.Features.Join;

namespace SlideWorks.WebApi.Infrastructure;

// The app's WebView loads the guest page with the app's guest id in a header (C3). On that document request, GuestCookie.HandOff
// sets sw_guest from it, so the page's HTTP calls use the same guest as the app's native connection. Only the guest page paths
// (/j/{code}, /join, and the bare /{code} of six digits, each with an optional leading language segment) and only a GET from the app (CLIENT_HEADER: app); everything else is untouched.
public static class GuestPageHandoff
{
    private static readonly PathString JOIN = new("/join");
    private static readonly PathString GUEST = new("/j");

    public static void Apply(HttpRequest request, HttpResponse response)
    {
        var path = JoinHostRouting.WithoutLanguage(request.Path);
        if (HttpMethods.IsGet(request.Method)
            && request.Headers[GuestCookie.CLIENT_HEADER].ToString() == GuestCookie.APP_CLIENT
            && (path.Equals(JOIN, StringComparison.OrdinalIgnoreCase) || path.StartsWithSegments(GUEST, StringComparison.OrdinalIgnoreCase)
                || JoinHostRouting.IsSixDigits(path.Value!)))
        {
            GuestCookie.HandOff(request, response);
        }
    }
}
