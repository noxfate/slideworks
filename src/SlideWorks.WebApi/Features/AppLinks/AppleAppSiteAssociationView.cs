using System.Text.Json.Serialization;
using SlideWorks.Core.Translations;

namespace SlideWorks.WebApi.Features.AppLinks;

// Apple's apple-app-site-association file: the app may open /j/<code> on any host, and on the join host also the bare six-character
// code, each also under every catalogue language's path segment (/th/j/*, /zh-hant/j/*). Every code is listed, never a /*/ wildcard,
// because the public host has SPA routes such as /decks/.... The public host never claims a six-character path, because the SPA has root routes of that length (such as /decks).
public sealed record AppleAppSiteAssociationView([property: JsonPropertyName("applinks")] AppleAppLinksView AppLinks)
{
    public static AppleAppSiteAssociationView From(string appId, bool onJoinHost)
    {
        var segments = LanguageCatalogue.All.Select(language => language.Code.ToLowerInvariant()).ToList();
        List<AppleAppLinkComponentView> components = [new("/j/*"), .. segments.Select(segment => new AppleAppLinkComponentView($"/{segment}/j/*"))];
        if (onJoinHost)
        {
            components.Add(new("/??????"));
            components.AddRange(segments.Select(segment => new AppleAppLinkComponentView($"/{segment}/??????")));
        }
        return new(new AppleAppLinksView([], [new AppleAppLinkDetailView([appId], components)]));
    }
}
