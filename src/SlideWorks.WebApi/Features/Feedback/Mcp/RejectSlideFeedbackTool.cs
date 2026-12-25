using System.ComponentModel;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;
using SlideWorks.WebApi.Features.Feedback.Views;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Mcp;

namespace SlideWorks.WebApi.Features.Feedback.Mcp;

[McpServerToolType]
public sealed class RejectSlideFeedbackTool
{
    [McpServerTool(Name = "reject_slide_feedback")]
    [Description("Reject a feedback comment on a slide you own — mark it as won't-fix. Only the deck owner can reject.")]
    public Task<CallToolResult> RejectSlideFeedback(
        FeedbackAccess access, ISlideComments comments, SlideCommentViews views,
        [Description("The deck's id.")] string deck,
        [Description("The 1-based slide number.")] int slide,
        [Description("The comment's id (a UUID string).")] string comment_id)
        => McpToolErrors.Run(async () =>
        {
            await access.RequireOwnerAsync(deck);
            var commentId = Guid.TryParse(comment_id, out var id) ? id : throw new BadRequestException("comment_id: must be a valid UUID");
            var comment = await comments.RejectAsync(deck, slide, commentId);
            return views.From(comment);
        });
}
