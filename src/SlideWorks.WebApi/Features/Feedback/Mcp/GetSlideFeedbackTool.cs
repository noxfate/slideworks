using System.ComponentModel;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;
using SlideWorks.WebApi.Features.Feedback.Views;
using SlideWorks.WebApi.Infrastructure.Mcp;

namespace SlideWorks.WebApi.Features.Feedback.Mcp;

[McpServerToolType]
public sealed class GetSlideFeedbackTool
{
    [McpServerTool(Name = "get_slide_feedback", ReadOnly = true)]
    [Description("Read the feedback comments on each slide of a deck you can edit, grouped by 1-based slide number. Each comment shows the author, text, status (\"open\", \"resolved\" or \"rejected\"), when it was left, and whether you wrote it (is_own). Use this to understand what reviewers want changed before iterating on the deck.")]
    public Task<CallToolResult> GetSlideFeedback(
        FeedbackAccess access,
        ISlideComments comments,
        SlideCommentViews views,
        [Description("The deck's id.")] string deck)
        => McpToolErrors.Run(async () =>
        {
            await access.RequireEditAsync(deck);
            var list = await comments.ListForDeckAsync(deck);
            return await views.ForDeckAsync(deck, list);
        });
}
