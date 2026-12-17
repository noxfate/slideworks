namespace SlideWorks.WebApi.Features.Qa.Data;

// How one translation of a question ended: Translated has its Text, Failed has none. Stored by name, camelCase on the wire.
public enum QuestionTranslationOutcome
{
    Translated,
    Failed,
}
