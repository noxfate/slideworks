using System.Globalization;
using System.Text;
using SlideWorks.WebApi.Infrastructure;

namespace SlideWorks.WebApi.Features.Pages;

// The opaque cursor of the pages list (SW-1430 D23): base64 of the offset of the next row. Anything that is not one is a
// BadRequestException.
public static class PageCursor
{
    public static string Write(int offset) => Convert.ToBase64String(Encoding.UTF8.GetBytes(offset.ToString(CultureInfo.InvariantCulture)));

    // The offset a cursor stands for; no cursor is the start.
    public static int Read(string? cursor)
    {
        if (string.IsNullOrEmpty(cursor))
        {
            return 0;
        }
        try
        {
            var text = Encoding.UTF8.GetString(Convert.FromBase64String(cursor));
            if (int.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out var offset))
            {
                return offset;
            }
        }
        catch (FormatException)
        {
            // Falls through to the refusal below: not base64.
        }
        throw new BadRequestException("That cursor isn't one this list gave out.");
    }
}
