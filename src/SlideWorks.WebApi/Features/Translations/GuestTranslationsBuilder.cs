using Agoda.IoC.Core;
using SlideWorks.Core.Translations;
using SlideWorks.WebApi.Features.Join;

namespace SlideWorks.WebApi.Features.Translations;

// GuestView.translations (SW-883 K5, D21): the primary first, then every other catalogue language in catalogue order. A
// language the deck offers while translations are on keeps its completeness from TranslationCoverage; every other one is
// 0 with no slides translated. The deck is loaded once and every language merges from that snapshot. It takes no ICurrentActor.
[RegisterPerRequest]
public class GuestTranslationsBuilder(TranslationMerge merge)
{
    // Never null: a live deck offers every catalogue language.
    public async Task<GuestTranslations> ForDeckAsync(string deckId)
    {
        var snapshot = await merge.LoadAsync(deckId);
        var settings = snapshot.Settings;
        var offered = settings.Enabled ? settings.Languages : [];

        // TODO: placement follows the chosen language (D21).
        var languages = new List<GuestLanguage>(LanguageCatalogue.All.Count)
        {
            Of(deckId, settings.Primary, 100),
        };
        foreach (var code in LanguageCatalogue.All.Select(l => l.Code).Where(code => code != settings.Primary))
        {
            var complete = offered.Contains(code)
                ? TranslationCoverage.Of(TranslationMerge.Merge(snapshot, code).Slides).Complete
                : 0;
            languages.Add(Of(deckId, code, complete));
        }

        return new GuestTranslations(settings.Primary, languages);
    }

    private static GuestLanguage Of(string deckId, string code, int complete)
    {
        var language = LanguageCatalogue.Find(code) ?? throw new InvalidOperationException($"Deck {deckId} offers {code}, which is not in the language catalogue.");
        return new GuestLanguage(language.Code, language.Name, language.EnglishName, language.Short, complete, CoverageOf(complete));
    }

    private static GuestSlideCoverage CoverageOf(int complete) => complete switch
    {
        100 => GuestSlideCoverage.All,
        0 => GuestSlideCoverage.None,
        _ => GuestSlideCoverage.Some,
    };
}
