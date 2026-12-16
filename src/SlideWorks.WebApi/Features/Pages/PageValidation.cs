using System.Globalization;

namespace SlideWorks.WebApi.Features.Pages;

// The rules of a page's own fields (C2), with the server's wording. Each check throws a PageRefusedException naming the
// field. Whether the short name is taken is the store's, which can look it up. Name and purpose are compared trimmed; the
// caller stores the trimmed values.
public static class PageValidation
{
    public static void Check(string name, string shortName, string purpose, string text)
    {
        if (name.Trim().Length is 0 or > PageLimits.NAME_MAX)
        {
            throw Refuse(PageErrorCodes.NAME_INVALID, "name", "Give the page a name of up to 80 characters.");
        }
        if (!PageLimits.IsShortName(shortName))
        {
            throw Refuse(PageErrorCodes.SHORT_NAME_INVALID, "shortName", "Short names use lowercase letters, digits and hyphens, 2 to 40 characters.");
        }
        if (purpose.Trim().Length is 0 or > PageLimits.PURPOSE_MAX)
        {
            throw Refuse(PageErrorCodes.PURPOSE_INVALID, "purpose", "Say what it is for in up to 160 characters.");
        }
        CheckText(text);
    }

    private static void CheckText(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            throw Refuse(PageErrorCodes.TEXT_INVALID, "text", "The text is empty.");
        }
        if (text.Length > PageLimits.TEXT_MAX)
        {
            throw Refuse(PageErrorCodes.TEXT_INVALID, "text", $"The text is {text.Length.ToString("N0", CultureInfo.InvariantCulture)} characters. The limit is 50,000.");
        }
    }

    private static PageRefusedException Refuse(string code, string field, string message) => new(code, field, message);
}
