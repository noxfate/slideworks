namespace SlideWorks.WebApi.Features.TranslationEngine;

// Whether the admin's translation log switch is on (TranslationDebugSettings.TranslationLog; no row is off, SW-1462 C2).
// The only place the switch is read: the caption records stamp each line from it, so a change applies from the next line.
public interface ITranslationLogSwitch
{
    Task<bool> IsOnAsync(CancellationToken cancellationToken);
}
