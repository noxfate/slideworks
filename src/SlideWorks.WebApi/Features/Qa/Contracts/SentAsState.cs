using System.Text.Json.Serialization;

namespace SlideWorks.WebApi.Features.Qa.Contracts;

// How the asker's own question reads for the speaker (QuestionSentAs.State, C8): Pending until the translation is stored,
// Translated once it is, Failed when it could not be translated. On the wire as a camelCase string.
[JsonConverter(typeof(JsonStringEnumConverter<SentAsState>))]
public enum SentAsState
{
    [JsonStringEnumMemberName("pending")]
    Pending,
    [JsonStringEnumMemberName("translated")]
    Translated,
    [JsonStringEnumMemberName("failed")]
    Failed,
}
