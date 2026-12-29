using System.Collections.Concurrent;
using Agoda.IoC.Core;

namespace SlideWorks.WebApi.Features.Feedback;

// TODO: the real backend task replaces this with an EF-backed implementation behind IFeedbackReader/IFeedbackCommands,
// turning the contract tests green against real persistence.
//
// Every deck's feedback, held for the process's lifetime (a restart loses everything), keyed by deck id then comment
// id. FeedbackReader and FeedbackCommands do the access checks, slide lookups, activity and events around this: it
// only stores and finds rows, the way a table would.
[RegisterSingleton]
public sealed class FeedbackInMemoryStore
{
    private readonly ConcurrentDictionary<string, ConcurrentDictionary<Guid, FeedbackComment>> _byDeck = new();

    public IReadOnlyList<FeedbackComment> ForDeck(string deckId)
        => _byDeck.TryGetValue(deckId, out var comments) ? [.. comments.Values] : [];

    // Null for an unknown id, or one that belongs to a different deck: the two are indistinguishable by design.
    public FeedbackComment? Find(string deckId, Guid commentId)
        => _byDeck.TryGetValue(deckId, out var comments) && comments.TryGetValue(commentId, out var comment) ? comment : null;

    public void Add(FeedbackComment comment) => _byDeck.GetOrAdd(comment.DeckId, static _ => new()).TryAdd(comment.Id, comment);
}
