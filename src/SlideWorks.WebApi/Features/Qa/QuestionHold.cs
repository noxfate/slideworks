namespace SlideWorks.WebApi.Features.Qa;

// How long a new question is held back from a reader who reads another language, so their translation can be stored first
// (D4). After Window the reader gets the original, marked as pending, and the translation is swapped in when it arrives.
public static class QuestionHold
{
    public static readonly TimeSpan Window = TimeSpan.FromSeconds(5);

    // True while the question, asked at askedAt, is inside its hold at now.
    public static bool IsHeld(DateTimeOffset askedAt, DateTimeOffset now) => now - askedAt < Window;
}
