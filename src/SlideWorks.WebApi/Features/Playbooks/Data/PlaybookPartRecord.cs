namespace SlideWorks.WebApi.Features.Playbooks.Data;

// One entry of a playbook's ordered parts (SW-1430 C1): a page, or the playbook's own text. A playbook with no rows is its own
// text alone (D19). PageName is the page's name when last saved, so a missing part can say what it was (D29).
public class PlaybookPartRecord
{
    public required string PlaybookId { get; set; }

    public int Position { get; set; }

    public PlaybookPartKind Kind { get; set; }

    public string? PageId { get; set; }

    public string? PageName { get; set; }
}
