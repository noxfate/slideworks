namespace SlideWorks.WebApi.Features.Playbooks.Views;

// The one-time notice about playbooks whose sharing became Private or Public (D3, D16). The server words the lines (C8).
public sealed record PlaybookNoticeView(IReadOnlyList<string> Lines);
