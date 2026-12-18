using System.ComponentModel;
using ModelContextProtocol.Protocol;
using ModelContextProtocol.Server;
using SlideWorks.WebApi.Features.Accounts;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity;
using SlideWorks.WebApi.Infrastructure.Mcp;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog.Mcp;

// get_translation_log (C5): the admin log over MCP. The agent's presenter must be an approved admin, read from the user row
// each call (D7), so a presenter demoted after the token was issued is refused. ICurrentActor.IsAdmin is false for every agent
// and is not used. Without talk it lists the logged talks; with talk it returns that talk's lines.
[McpServerToolType]
public sealed class GetTranslationLogTool
{
    public const string TOOL = "get_translation_log";

    [McpServerTool(Name = TOOL, ReadOnly = true)]
    [Description("Read the translation log: what the speaker's phone heard in a talk, the cleaned line, and the text each audience language was shown, with models and timings. Without talk, lists the logged talks. Only for an admin's agent, and only while an admin has kept a log.")]
    public Task<CallToolResult> GetTranslationLog(
        ITranslationLogReader reader,
        ICurrentActor actor,
        IUserAccounts accounts,
        [Description("A talk's run id from the list. Leave out to list the logged talks.")] string? talk = null)
        => McpToolErrors.Run<object>(async () =>
        {
            var presenter = actor.PresenterId is { } id ? await accounts.FindAsync(id) : null;
            if (presenter is not { IsAdmin: true, Access: UserAccess.Approved })
            {
                throw new BadRequestException(TranslationLogErrors.ADMIN_ONLY);
            }

            if (talk == null)
            {
                return await reader.ListAsync(CancellationToken.None);
            }

            return Guid.TryParse(talk, out var runId)
                ? await reader.TalkAsync(runId, CancellationToken.None)
                : throw new NotFoundException(TranslationLogErrors.NO_LOG);
        });
}
