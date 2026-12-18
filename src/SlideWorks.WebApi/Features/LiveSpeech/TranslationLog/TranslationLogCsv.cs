using System.Globalization;
using System.Text;
using System.Text.Json;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// The CSV download of one talk (SW-1462 C4, D13): UTF-8 with a BOM for spreadsheet apps, CRLF line ends, RFC 4180 quoting,
// one row per line and four columns per language (text, outcome, model, translate ms). A null, and a language the line
// didn't go to, are empty cells. A cell that a spreadsheet would read as a formula gets a leading apostrophe. Enums are
// camelCase, as on the wire.
public static class TranslationLogCsv
{
    private static readonly string[] LINE_COLUMNS = ["seq", "at", "slide", "heard_lang", "heard", "cleaned", "revised", "cleanup_outcome"];

    public static byte[] Write(TranslationLogTalkView talk)
    {
        var header = new List<string?>(LINE_COLUMNS);
        foreach (var lang in talk.Languages)
        {
            header.AddRange([lang, $"{lang}_outcome", $"{lang}_model", $"{lang}_ms"]);
        }
        var text = new StringBuilder();
        Row(text, header);
        foreach (var line in talk.Lines)
        {
            var cells = new List<string?>
            {
                Number(line.Seq), line.At, Number(line.Slide), line.HeardLang, line.Heard, line.Cleaned, line.Revised,
                line.CleanupOutcome is { } outcome ? Word(outcome) : null,
            };
            foreach (var lang in talk.Languages)
            {
                var delivery = line.Deliveries.FirstOrDefault(d => d.Lang == lang);
                cells.AddRange(delivery == null
                    ? [null, null, null, null]
                    : [delivery.Text, Word(delivery.Outcome), delivery.Model, Number(delivery.TranslateMs)]);
            }
            Row(text, cells);
        }
        return [.. Encoding.UTF8.GetPreamble(), .. Encoding.UTF8.GetBytes(text.ToString())];
    }

    private static void Row(StringBuilder text, IEnumerable<string?> cells) => text.AppendJoin(',', cells.Select(Cell)).Append("\r\n");

    private static string Number(int value) => value.ToString(CultureInfo.InvariantCulture);

    private static string Word<T>(T value) where T : struct, Enum => JsonNamingPolicy.CamelCase.ConvertName(value.ToString());

    private static string Cell(string? value)
    {
        if (string.IsNullOrEmpty(value))
        {
            return "";
        }
        if (value[0] is '=' or '+' or '-' or '@' or '\t' or '\r')
        {
            value = "'" + value;
        }
        return value.IndexOfAny(['"', ',', '\r', '\n']) >= 0 ? $"\"{value.Replace("\"", "\"\"", StringComparison.Ordinal)}\"" : value;
    }
}
