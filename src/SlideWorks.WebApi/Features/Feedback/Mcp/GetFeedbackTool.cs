using System.ComponentModel;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;
using SlideWorks.WebApi.Features.Feedback.Views;
using SlideWorks.WebApi.Infrastructure.Mcp;

namespace SlideWorks.WebApi.Features.Feedback.Mcp;

[McpServerToolType]
public sealed class GetFeedbackTool
{
    [McpServerTool(Name = "get_feedback", ReadOnly = true)]
    [Description("Read the feedback left on a deck's slides (SW-2070), oldest-first within each slide and each thread: every comment regardless of its approvalStatus (\"pending\", \"approved\" or \"rejected\"), so the agent sees the whole picture and decides for itself what to act on. Each top-level comment carries its slide number, who wrote it, whether it is resolved, and its replies. Give slide to read one slide only. Needs edit access to the deck (404 \"Deck not found\" otherwise).")]
    public Task<CallToolResult> GetFeedback(
        FeedbackAgentAccess access,
        [Description("The deck's id.")] string deck,
        [Description("Only this slide's feedback, by its 1-based number.")] int? slide = null)
        => McpToolErrors.Run(async () =>
        {
            var view = await access.GetAsync(deck);
            return slide is { } number ? view with { Slides = [.. view.Slides.Where(s => s.Slide == number)] } : view;
        });
}
