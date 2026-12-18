using System.Text;
using Agoda.IoC.Core;
using SlideWorks.Core.TranslationEngine;
using SlideWorks.WebApi.Features.TranslationEngine;
using SlideWorks.WebApi.Infrastructure;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// TODO: replace with a reader over CaptionLines and CaptionDeliveries; this answers the contract samples for any talk.
[RegisterPerRequest(For = typeof(ITranslationLogReader))]
public class StubTranslationLogReader : ITranslationLogReader
{
    public Task<TranslationLogListView> ListAsync(CancellationToken ct) => Task.FromResult(SampleList());

    public Task<TranslationLogTalkView> TalkAsync(Guid runId, CancellationToken ct) => Task.FromResult(SampleTalk(runId));

    public Task<TranslationLogFile> ExportAsync(Guid runId, string? format, CancellationToken ct)
    {
        var talk = SampleTalk(runId);
        var day = talk.Started[..10];
        var name = $"translation-log-{day}-{runId.ToString()[..8]}";
        return format switch
        {
            "json" => Task.FromResult(new TranslationLogFile(
                System.Text.Json.JsonSerializer.SerializeToUtf8Bytes(talk, JSON), "application/json; charset=utf-8", $"{name}.json")),
            "csv" => Task.FromResult(new TranslationLogFile(Csv(talk), "text/csv; charset=utf-8", $"{name}.csv")),
            _ => throw new RefusalException(StatusCodes.Status400BadRequest, TranslationLogErrors.FORMAT_UNKNOWN, TranslationLogErrors.FORMAT_UNKNOWN_MESSAGE),
        };
    }

    private static readonly System.Text.Json.JsonSerializerOptions JSON = new(System.Text.Json.JsonSerializerDefaults.Web)
    {
        Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter(System.Text.Json.JsonNamingPolicy.CamelCase) },
    };

    private static TranslationLogListView SampleList() => new(true,
    [
        new TranslationLogTalkRow("0b6f7f6e-3c1a-4a52-9d0e-6a1f2c8d4e11", "7Kq2xYp9LmQa", "Q3 roadmap", "2026-12-16 14:05 UTC", ["en", "ja", "th"], 2),
        new TranslationLogTalkRow("5d2c91aa-71e4-4c0b-8f36-2b9e07a3c5d8", "3Nw8vTc5HsBe", "Team offsite", "2026-12-15 09:30 UTC", ["en", "ja"], 14),
    ]);

    private static TranslationLogTalkView SampleTalk(Guid runId) => new(runId.ToString(), "7Kq2xYp9LmQa", "Q3 roadmap", "2026-12-16 14:05 UTC", ["ja", "th"],
    [
        new TranslationLogLine(1, "00:00", 1, "en", "so the road map has three themes", "So the roadmap has three themes.", "So, the roadmap has three themes.", CleanupOutcome.Cleaned,
        [
            new TranslationLogDelivery("ja", "ロードマップには3つのテーマがあります。", TranslationOutcome.Translated, "hy-mt2-1.8b", 412, 3),
            new TranslationLogDelivery("th", "แผนงานมีสามหัวข้อ", TranslationOutcome.Translated, "hy-mt2-1.8b", 388, 2),
        ]),
        new TranslationLogLine(2, "00:06", 2, "en", "first up is search", "First up is search.", null, null,
        [
            new TranslationLogDelivery("ja", "First up is search.", TranslationOutcome.Unreachable, null, 0, 2),
        ]),
    ]);

    // The CSV of C4: BOM, CRLF, RFC 4180 quoting, a formula guard, four columns per language.
    private static byte[] Csv(TranslationLogTalkView talk)
    {
        var header = new List<string> { "seq", "at", "slide", "heard_lang", "heard", "cleaned", "revised", "cleanup_outcome" };
        foreach (var lang in talk.Languages)
        {
            header.AddRange([lang, $"{lang}_outcome", $"{lang}_model", $"{lang}_ms"]);
        }
        var text = new StringBuilder().Append(string.Join(',', header.Select(Cell))).Append("\r\n");
        foreach (var line in talk.Lines)
        {
            var cells = new List<string?> { line.Seq.ToString(), line.At, line.Slide.ToString(), line.HeardLang, line.Heard, line.Cleaned, line.Revised, line.CleanupOutcome?.ToString().ToLowerInvariant() };
            foreach (var lang in talk.Languages)
            {
                var delivery = line.Deliveries.SingleOrDefault(d => d.Lang == lang);
                cells.AddRange(delivery == null
                    ? [null, null, null, null]
                    : [delivery.Text, delivery.Outcome.ToString().ToLowerInvariant(), delivery.Model, delivery.TranslateMs.ToString()]);
            }
            text.Append(string.Join(',', cells.Select(Cell))).Append("\r\n");
        }
        return [.. Encoding.UTF8.GetPreamble(), .. Encoding.UTF8.GetBytes(text.ToString())];
    }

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
        return value.IndexOfAny(['"', ',', '\r', '\n']) >= 0 ? $"\"{value.Replace("\"", "\"\"")}\"" : value;
    }
}
