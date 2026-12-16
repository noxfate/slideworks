using SlideWorks.WebApi.Features.Pages;
using SlideWorks.WebApi.Features.Playbooks.Data;

namespace SlideWorks.WebApi.Features.Playbooks.Views;

// One part of a playbook as the reader sees it (SW-1430 C3). A prompt part sets only Kind and Length (the own text's
// length). For a page, Owner is a display name, null when the reader owns it; a missing page carries its stored name and null
// Visibility, Revision and Length.
public sealed record PlaybookPartView(
    PlaybookPartKind Kind,
    string? PageId,
    string? ShortName,
    string? Name,
    string? Owner,
    Visibility? Visibility,
    long? Revision,
    int? Length,
    PlaybookPartMissing? Missing);
