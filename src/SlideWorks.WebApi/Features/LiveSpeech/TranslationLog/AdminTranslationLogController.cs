using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SlideWorks.WebApi.Infrastructure;
using SlideWorks.WebApi.Infrastructure.Identity.Gate;

namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// The admin's translation log (C4): the talks list, one talk, its download and the two clears. A talk that has no log, and a
// run id that isn't a GUID, answer 404; an unknown download format answers 400 format_unknown.
[Route("api/admin/translation-log")]
[Authorize(Policy = AdminPolicy.NAME)]
public class AdminTranslationLogController(ITranslationLogReader reader, ITranslationLogCommands commands) : ApiControllerBase
{
    [HttpGet]
    [ProducesResponseType<TranslationLogListView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status403Forbidden)]
    public Task<TranslationLogListView> List(CancellationToken cancellationToken) => reader.ListAsync(cancellationToken);

    [HttpGet("{runId:guid}")]
    [ProducesResponseType<TranslationLogTalkView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public Task<TranslationLogTalkView> Talk(Guid runId, CancellationToken cancellationToken) => reader.TalkAsync(runId, cancellationToken);

    [HttpGet("{runId:guid}/export")]
    [ProducesResponseType<FileContentResult>(StatusCodes.Status200OK)]
    [ProducesResponseType<RefusalResponse>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public async Task<FileContentResult> Export(Guid runId, [FromQuery] string? format, CancellationToken cancellationToken)
    {
        var file = await reader.ExportAsync(runId, format, cancellationToken);
        return File(file.Bytes, file.ContentType, file.FileName);
    }

    [HttpPost("{runId:guid}/clear")]
    [ProducesResponseType<TranslationLogListView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status403Forbidden)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status404NotFound)]
    public Task<TranslationLogListView> ClearTalk(Guid runId, CancellationToken cancellationToken) => commands.ClearTalkAsync(runId, cancellationToken);

    [HttpPost("clear")]
    [ProducesResponseType<TranslationLogListView>(StatusCodes.Status200OK)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType<ErrorResponse>(StatusCodes.Status403Forbidden)]
    public Task<TranslationLogListView> ClearAll(CancellationToken cancellationToken) => commands.ClearAllAsync(cancellationToken);
}
