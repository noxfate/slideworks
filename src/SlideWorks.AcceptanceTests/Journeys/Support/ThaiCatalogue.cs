using System.Text.Json;
using System.Text.RegularExpressions;

namespace SlideWorks.AcceptanceTests.Journeys.Support;

// What a guest seated in Thai reads: the entry for an English key in the core catalogue's th.json, with its placeholders
// filled in. The journeys read the wording from the file, so a change to the translation does not break them.
public static partial class ThaiCatalogue
{
    private static readonly Lazy<Dictionary<string, string>> _entries = new(Load);

    // The Thai text of an English key. Each value is a placeholder name and what fills it; a plural with only the `other`
    // branch (Thai has only `other`) takes its `#` from the number.
    public static string Text(string englishKey, params (string Name, object Value)[] values)
    {
        var text = _entries.Value[englishKey];
        text = OtherOnlyPlural().Replace(text, match =>
        {
            var number = values.Single(value => value.Name == match.Groups["name"].Value).Value;
            return match.Groups["body"].Value.Replace("#", Convert.ToString(number));
        });
        foreach (var (name, value) in values) text = text.Replace("{" + name + "}", Convert.ToString(value));
        return text;
    }

    private static Dictionary<string, string> Load()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !Directory.Exists(Path.Combine(directory.FullName, "src", "SlideWorks.Core.Client")))
            directory = directory.Parent;
        var root = directory ?? throw new InvalidOperationException("The repository root was not found above the test output.");
        var file = Path.Combine(root.FullName, "src", "SlideWorks.Core.Client", "src", "i18n", "catalogue", "th.json");
        return JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(file)).ShouldNotBeNull();
    }

    [GeneratedRegex(@"\{(?<name>\w+), plural, other \{(?<body>[^{}]*)\}\}")]
    private static partial Regex OtherOnlyPlural();
}
