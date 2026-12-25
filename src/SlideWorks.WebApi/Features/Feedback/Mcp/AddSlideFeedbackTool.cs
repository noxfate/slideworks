using System.ComponentModel;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;
using SlideWorks.WebApi.Features.Feedback.Views;
using SlideWorks.WebApi.Infrastructure.Mcp;

namespace SlideWorks.WebApi.Features.Feedback.Mcp;

[McpServerToolType]
public sealed class AddSlideFeedbackTool
{
    [McpServerTool(Name = "add_slide_feedback")]
    [Description("Add a feedback comment to a specific slide in a deck you can edit. slide is the 1-based slide number. Use this to flag issues you notice while reviewing.")]
    public Task<CallToolResult> AddSlideFeedback(
        FeedbackAccess access,
        ISlideComments comments,
        SlideCommentViews views,
        [Description("The deck's id.")] string deck,
        [Description("The 1-based slide number.")] int slide,
        [Description("The feedback text.")] string text)
        => McpToolErrors.Run(async () =>
        {
            await access.RequireEditAsync(deck);
            var actorId = access.RequireActorId();
            var actorName = access.ActorName();
            var comment = await comments.AddAsync(deck, slide, actorId, actorName, text);
            return views.From(comment);
        });
}
