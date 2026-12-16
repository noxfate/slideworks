namespace SlideWorks.WebApi.Features.Playbooks.Views;

// GET /api/playbooks/{id}/joined (src/contracts/screens/playbook-joined.json): PromptJoin's text for the saved playbook as
// the reader sees it. Length is Text's length, Parts counts the parts joined (an empty own text is not one) and Missing
// counts the missing page parts.
public sealed record PlaybookJoinedView(string Text, int Length, int Parts, int Missing);
