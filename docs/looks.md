# Looks: templates and palettes

A deck's look is a **template** plus a **palette**, and nothing else. There are no themes, and a slide never stores a
colour or a font.

- **Templates** hold structure and house style: the layouts allowed, the chrome defaults (part tracker, footer, progress
  bar), fonts, radius and shadow, title art and ornament. Built in: `talk`, `workshop` and `update`. A template can
  carry its own palette and lock it, so picking that template also picks its palette.
- **Palettes** hold every colour: surfaces, ink, the accent family, the roles (positive, negative, caution, deep dive),
  dark slides and the tone-panel pairs. Built in: Cobalt (the default), Ember, Plum and Midnight. Each one passes a
  contrast check over its colour pairs, and the build fails if a pair drops below its bar.
- The built-in catalogue is data in `src/contracts/templates.json` and `src/contracts/palettes.json`. A person can also
  make templates of their own: fonts, logos, title art, colours and layouts, published as versions and shared like a
  deck. `GET /api/looks` is per person: it lists the built-ins and the templates that person owns or was given.
  Agents read the same list with `list_templates` and `list_palettes`. An agent importing an existing deck calls `import_guide` first. How to make and use a template is in
  [`templates.md`](templates.md), and the layouts added with them are in [`layouts.md`](layouts.md).
- A deck picks its look when it's made (the New deck dialog, or `create_deck`) and can change it at any time (the deck
  page's Look panel, `PUT /api/decks/{id}/look`, or `set_look`). A deck can also switch the template's chrome on or
  off and add a logo. Colours change only by picking another palette: there is no free colour picker.
- A slide flagged `deep_dive` gets the deep-dive bar and pill, is listed on its part's divider (unless the template
  turns that off), and its speaker notes start with "Deep dive. Skip if short of time." The prefix is added when the
  notes are read, so clearing the flag removes it.
- How many new decks keep a built-in look unchanged is SW-2's Measure, a query in [`measures.md`](measures.md). The uploaded-templates Measure is in [`measures.md#uploaded-templates-sw-50`](measures.md#uploaded-templates-sw-50).
