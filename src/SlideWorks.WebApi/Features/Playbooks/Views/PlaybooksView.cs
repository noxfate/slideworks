namespace SlideWorks.WebApi.Features.Playbooks.Views;

// GET /api/playbooks (src/contracts/screens/playbooks.json): the caller's own playbooks, other people's Public ones, and
// the one-time notice (null when there is none).
public sealed record PlaybooksView(IReadOnlyList<PlaybookRowView> Mine, IReadOnlyList<PlaybookRowView> Public, PlaybookNoticeView? Notice);
