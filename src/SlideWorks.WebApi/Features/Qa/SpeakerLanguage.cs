using Agoda.IoC.Core;
using SlideWorks.WebApi.Features.Live;
using SlideWorks.WebApi.Features.Translations;

namespace SlideWorks.WebApi.Features.Qa;

// The speaker's language for a deck: the captions language the big screen is set to, and when it shows the words as heard
// (or translations are off), the deck's primary language.
[RegisterPerRequest(For = typeof(ISpeakerLanguage))]
public class SpeakerLanguage(IScreenCaptions screenCaptions, IDeckTranslations translations) : ISpeakerLanguage
{
    public async Task<string> ForDeckAsync(string deckId, CancellationToken cancellationToken)
        => (await screenCaptions.ForDeckAsync(deckId, cancellationToken)).Language ?? (await translations.ForDeckAsync(deckId)).Primary;
}
