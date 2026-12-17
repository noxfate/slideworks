namespace SlideWorks.WebApi.Features.Qa.Contracts;

// A translated question as it was asked (GuestQuestion.Original, C8, D1): the text the asker typed and its language, a
// catalogue code. Only on a question whose Translation is Translated.
public sealed record QuestionOriginal(string Text, string Language);
