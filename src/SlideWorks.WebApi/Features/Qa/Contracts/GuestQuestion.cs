using SlideWorks.Core.Qa;

namespace SlideWorks.WebApi.Features.Qa.Contracts;

// One question on a guest's phone (guest-questions.json, Q4, C8). Number is the question's 1-based position in its round, the
// only id on the wire. State is open or answered, or for the guest's own question also waiting or hidden: another guest's
// hidden or waiting question is never sent. Name is null for an anonymous question. Text is in the reader's language when
// Translation is Translated, else the original. AgeMinutes is whole minutes since it was asked (the phone words it, D22).
// Votes is an integer, frozen once answered. Original holds the asked text and language when Translation is Translated, else
// null. Yours is true on this guest's own question and, with SentAs (how the speaker reads it), is the only thing that ties a
// question to a guest: no view says which guest asked or upvoted.
public sealed record GuestQuestion(
    int Number,
    string Text,
    string? Name,
    int AgeMinutes,
    QuestionStatus State,
    int Votes,
    bool OnScreen,
    bool Yours,
    QuestionTranslationState Translation,
    QuestionOriginal? Original,
    QuestionSentAs? SentAs);
