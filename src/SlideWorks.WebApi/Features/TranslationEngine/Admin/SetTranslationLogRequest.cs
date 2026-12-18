using System.Text.Json.Serialization;

namespace SlideWorks.WebApi.Features.TranslationEngine.Admin;

// PUT /api/admin/translations/log: turns the translation log on or off (SW-1462 C2).
public sealed record SetTranslationLogRequest([property: JsonRequired] bool On);
