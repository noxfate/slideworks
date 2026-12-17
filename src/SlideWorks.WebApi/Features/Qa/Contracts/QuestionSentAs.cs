namespace SlideWorks.WebApi.Features.Qa.Contracts;

// How the asker's own question reads for the speaker (GuestQuestion.SentAs, C8, D5): the speaker-language text, which is null
// until it is stored (Pending) and when it failed, the speaker's language (a catalogue code) and the state. Only on the asker's
// own question, and only when its language differs from the speaker's.
public sealed record QuestionSentAs(string? Text, string Language, SentAsState State);
