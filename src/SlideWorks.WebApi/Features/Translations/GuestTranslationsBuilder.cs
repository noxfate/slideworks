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

        // The list is the placement's list (D21): a guest may pick any of these, and one the deck has no slides in reads the primary.
        var languages = new List<GuestLanguage>(LanguageCatalogue.All.Count)
        {
            Of(deckId, settings.Primary, new LanguageCoverage(1, 1, 0, 0, 100)),
        };
        foreach (var code in LanguageCatalogue.All.Select(l => l.Code).Where(code => code != settings.Primary))
        {
            var coverage = offered.Contains(code)
                ? TranslationCoverage.Of(TranslationMerge.Merge(snapshot, code).Slides)
                : new LanguageCoverage(0, 0, 0, 0, 0);
            languages.Add(Of(deckId, code, coverage));
        }

        return new GuestTranslations(settings.Primary, languages);
    }

    private static GuestLanguage Of(string deckId, string code, LanguageCoverage coverage)
    {
        var language = LanguageCatalogue.Find(code) ?? throw new InvalidOperationException($"Deck {deckId} offers {code}, which is not in the language catalogue.");
        return new GuestLanguage(language.Code, language.Name, language.EnglishName, language.Short, coverage.Complete, CoverageOf(coverage));
    }

    // C6: none without a current slide translation, all when nothing is stale or missing, otherwise some. Complete is a
    // truncated percentage, so it can read 0 while a line is translated; the counts decide.
    public static GuestSlideCoverage CoverageOf(LanguageCoverage coverage)
    {
        if (coverage.Current == 0)
        {
            return GuestSlideCoverage.None;
        }

        return coverage.Stale == 0 && coverage.Missing == 0 ? GuestSlideCoverage.All : GuestSlideCoverage.Some;
    }
}
