namespace SlideWorks.WebApi.Features.Feedback;

public interface ISlideComments
{
    Task<IReadOnlyList<SlideComment>> ListForDeckAsync(string deckId);
    Task<SlideComment> AddAsync(string deckId, int slideNumber, Guid authorId, string authorName, string text);
    Task<SlideComment> EditAsync(string deckId, int slideNumber, Guid commentId, Guid actorId, string text);
    Task DeleteAsync(string deckId, int slideNumber, Guid commentId, Guid actorId);
    Task<SlideComment> ResolveAsync(string deckId, int slideNumber, Guid commentId);
    Task<SlideComment> RejectAsync(string deckId, int slideNumber, Guid commentId);
}
