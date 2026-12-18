namespace SlideWorks.WebApi.Features.LiveSpeech.TranslationLog;

// The words and codes of the log's refusals; the server words every error.
public static class TranslationLogErrors
{
    public const string NO_LOG = "That talk has no log.";
    public const string FORMAT_UNKNOWN = "format_unknown";
    public const string FORMAT_UNKNOWN_MESSAGE = "Pick csv or json.";
    public const string ADMIN_ONLY = "Only an admin's agent can read the translation log.";
}
