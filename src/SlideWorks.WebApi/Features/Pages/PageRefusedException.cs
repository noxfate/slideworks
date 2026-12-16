namespace SlideWorks.WebApi.Features.Pages;

// Thrown by the page services when they refuse an action; the action has changed nothing. Code is one of PageErrorCodes,
// Field the page field the refusal is about (null when it is about the whole page), and the message is the text the
// person sees. PageErrorsAttribute answers it as 400, or 409 for revision_stale.
public sealed class PageRefusedException(string code, string? field, string message) : Exception(message)
{
    public string Code { get; } = code;

    public string? Field { get; } = field;
}
