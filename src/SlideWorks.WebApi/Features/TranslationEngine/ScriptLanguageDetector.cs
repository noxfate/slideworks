using System.Text;
using System.Text.RegularExpressions;
using Agoda.IoC.Core;
using Lingua;

namespace SlideWorks.WebApi.Features.TranslationEngine;

// The engine's ILanguageDetector (SW-943 K2b, D6, D24): synchronous, in-process, no model or HTTP call, and the text is
// never logged (D18). It returns a LanguageCatalogue code, and the hint whenever it is unsure, its answer is not in the
// catalogue, or anything goes wrong. It never throws. The rules, in order:
//   1. Count the letters of each script (Thai, kana, Hangul, Han, Latin, other). Digits, punctuation, emoji, URLs and
//      @names don't count. No letters, or a tie for the most, gives the hint.
//   2. The script with the most letters decides: Thai is th, any kana is ja (kana beside Han is Japanese), Hangul is ko.
//   3. Han only: the hint when it is zh-Hans, zh-Hant or yue; otherwise Simplified or Traditional by the characters
//      that exist in one form only (HanVariants), and zh-Hans when none tells.
//   4. Latin: the Lingua n-gram detector (Apache-2.0, models ship in its package) over the ten Latin catalogue
//      languages. The hint when the text is short, when Lingua is unsure between its first and second guess, or when the
//      hint is its second guess within HINT_MARGIN of the first (a near-tie goes to the hint). A fast low
//      accuracy pass decides; the slower probabilities are computed only when it disagrees with a Latin hint.
//   5. Any other script (Cyrillic, Arabic) is not in the catalogue: the hint.
// The detector is built once and is safe on many threads (Lingua's own contract).
[RegisterSingleton(For = typeof(ILanguageDetector))]
public sealed class ScriptLanguageDetector : ILanguageDetector
{
    // Fewer Latin letters than this are too little for n-grams: "ok?", "API", "thanks".
    private const int MIN_LATIN_LETTERS = 12;

    // The hint wins over Lingua's first guess when the hint is its second guess (or first) and trails the first by less
    // than this much probability: 0.2 keeps a near-tie (id 0.54 against ms 0.46) with the hint and a clear answer
    // (vi 1.00 against en 0.00) with Lingua.
    private const double HINT_MARGIN = 0.2;

    // Lingua answers Unknown when its first guess does not lead the second by this relative distance.
    private const double MIN_DISTANCE = 0.1;

    private static readonly Dictionary<Lingua.Language, string> _latin = new()
    {
        [Lingua.Language.English] = "en",
        [Lingua.Language.Spanish] = "es",
        [Lingua.Language.French] = "fr",
        [Lingua.Language.German] = "de",
        [Lingua.Language.Italian] = "it",
        [Lingua.Language.Portuguese] = "pt",
        [Lingua.Language.Dutch] = "nl",
        [Lingua.Language.Indonesian] = "id",
        [Lingua.Language.Malay] = "ms",
        [Lingua.Language.Vietnamese] = "vi",
    };

    private static readonly Lazy<LanguageDetector> _ngrams = new(() => LanguageDetectorBuilder
        .FromLanguages([.. _latin.Keys])
        .WithPreloadedLanguageModels()
        .WithLowAccuracyMode()
        .WithMinimumRelativeDistance(MIN_DISTANCE)
        .Build());

    // Normal accuracy mode, built only when the fast guess disagrees with a Latin hint: it is slow (milliseconds) but
    // its probabilities are meaningful for near-ties, which the low accuracy mode flattens.
    private static readonly Lazy<LanguageDetector> _confidences = new(() => LanguageDetectorBuilder
        .FromLanguages([.. _latin.Keys])
        .WithPreloadedLanguageModels()
        .Build());

    // A bare domain with an optional port and path: slides.example.com/questions/when.
    private static readonly Regex _domain = new(
        @"^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)*\.[A-Za-z]{2,}(:\d+)?([/?#]\S*)?$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant,
        TimeSpan.FromMilliseconds(50));

    private enum Script { Thai, Kana, Hangul, Han, Latin, Other }

    public string Detect(string text, string hint)
    {
        try
        {
            return DetectOrHint(text, hint);
        }
        catch (Exception)
        {
            return hint;
        }
    }

    private static string DetectOrHint(string text, string hint)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return hint;
        }
        var counts = Count(text);
        var best = Script.Thai;
        var most = 0;
        var tied = false;
        foreach (var script in Enum.GetValues<Script>())
        {
            if (counts[(int)script] > most)
            {
                best = script;
                most = counts[(int)script];
                tied = false;
            }
            else if (counts[(int)script] == most && most > 0)
            {
                tied = true;
            }
        }
        if (most == 0 || tied)
        {
            return hint;
        }
        // Kana beside Han is Japanese, however many Han letters there are: kanji outnumber the kana in a short sentence.
        if (counts[(int)Script.Kana] > 0 && best is Script.Han or Script.Kana)
        {
            return "ja";
        }
        return best switch
        {
            Script.Thai => "th",
            Script.Hangul => "ko",
            Script.Han => DetectChinese(text, hint),
            Script.Latin => DetectLatin(text, counts[(int)Script.Latin], hint),
            _ => hint,
        };
    }

    private static string DetectChinese(string text, string hint)
    {
        if (hint is "zh-Hans" or "zh-Hant" or "yue")
        {
            return hint;
        }
        var traditional = 0;
        var simplified = 0;
        foreach (var character in text)
        {
            traditional += HanVariants.TRADITIONAL_ONLY.Contains(character) ? 1 : 0;
            simplified += HanVariants.SIMPLIFIED_ONLY.Contains(character) ? 1 : 0;
        }
        return traditional > simplified ? "zh-Hant" : "zh-Hans";
    }

    private static string DetectLatin(string text, int letters, string hint)
    {
        if (letters < MIN_LATIN_LETTERS)
        {
            return hint;
        }
        if (!_latin.TryGetValue(_ngrams.Value.DetectLanguageOf(Prose(text)), out var guess))
        {
            return hint;
        }
        return guess != hint && HintIsNearTie(Prose(text), hint) ? hint : guess;
    }

    private static bool HintIsNearTie(string prose, string hint)
    {
        if (!_latin.ContainsValue(hint))
        {
            return false;
        }
        var ranked = _confidences.Value.ComputeLanguageConfidenceValues(prose).Take(2).ToArray();
        var top = ranked[0].Value;
        return ranked.Any(entry => _latin.TryGetValue(entry.Key, out var code) && code == hint && top - entry.Value < HINT_MARGIN);
    }

    private static int[] Count(string text)
    {
        var counts = new int[Enum.GetValues<Script>().Length];
        foreach (var word in text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Where(word => !IsNotProse(word)))
        {
            foreach (var rune in word.EnumerateRunes().Where(Rune.IsLetter))
            {
                counts[(int)ScriptOf(rune.Value)]++;
            }
        }
        return counts;
    }

    // The text without its URLs and @names, which tell nothing about the language.
    private static string Prose(string text) =>
        string.Join(' ', text.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries).Where(word => !IsNotProse(word)));

    // A URL, a domain with a path, or an @name or address, even with brackets or punctuation around it.
    private static bool IsNotProse(string word)
    {
        var token = word.Trim('(', ')', '[', ']', '{', '}', '<', '>', '"', '\'', '.', ',', ';', ':', '!', '?');
        return token.Contains('@') || token.Contains("://", StringComparison.Ordinal) || token.StartsWith('/')
            || token.StartsWith("www.", StringComparison.OrdinalIgnoreCase) || _domain.IsMatch(token);
    }

    private static Script ScriptOf(int code) => code switch
    {
        >= 0x0E00 and <= 0x0E7F => Script.Thai,
        >= 0x3040 and <= 0x30FF or >= 0x31F0 and <= 0x31FF or >= 0xFF66 and <= 0xFF9F => Script.Kana,
        >= 0xAC00 and <= 0xD7AF or >= 0x1100 and <= 0x11FF or >= 0x3130 and <= 0x318F => Script.Hangul,
        >= 0x3400 and <= 0x4DBF or >= 0x4E00 and <= 0x9FFF or >= 0xF900 and <= 0xFAFF or >= 0x20000 and <= 0x2FA1F => Script.Han,
        < 0x250 or >= 0x1E00 and <= 0x1EFF => Script.Latin,
        _ => Script.Other,
    };
}
