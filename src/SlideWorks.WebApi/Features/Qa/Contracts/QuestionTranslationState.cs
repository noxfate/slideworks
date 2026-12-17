using System.Text.Json.Serialization;

namespace SlideWorks.WebApi.Features.Qa.Contracts;

// How a question reads for the one who asks for it (C8, D4, D29): None when it was asked in the reader's language, Translated
// when its text is the stored translation, Pending when the translation isn't stored yet (the text is the original), Failed
// when a stored failure means it stays the original. On the wire as a camelCase string.
[JsonConverter(typeof(JsonStringEnumConverter<QuestionTranslationState>))]
public enum QuestionTranslationState
{
    [JsonStringEnumMemberName("none")]
    None,
    [JsonStringEnumMemberName("translated")]
    Translated,
    [JsonStringEnumMemberName("pending")]
    Pending,
    [JsonStringEnumMemberName("failed")]
    Failed,
}
