using SlideWorks.Core.Qa;

namespace SlideWorks.WebApi.Features.Qa.Contracts;

// GET /api/join/{code}/questions and its language-prefixed form (guest-questions.json "view", Q4, C8): what the room may do
// now, every open and answered question that isn't hidden plus this guest's own in any state, in number order (the phone
// sorts), this guest's own upvotes and the speaker's language (a catalogue code). Also the "current" of a stale vote's 409.
public sealed record GuestQuestionsView(QaRoom Room, IReadOnlyList<GuestQuestion> Questions, MyVotes Mine, string SpeakerLanguage);
