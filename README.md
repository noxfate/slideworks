<p align="center">
  <a href="https://slideworks.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="design/brand/logo/lockup-dark.svg">
      <img src="design/brand/logo/lockup-light.svg" alt="SlideWorks" height="72">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://slideworks.app">Website</a> ·
  <a href="https://docs.slideworks.app">Docs</a> ·
  <a href="https://docs.slideworks.app/start/quickstart/">Run your own server</a>
</p>

## What is this?

SlideWorks is a web app for slide decks that your AI agent builds and the whole room can join from their phones.

<a href="https://youtu.be/rzPm8daG6kY"><img src="design/video/intro.jpg" alt="Play the SlideWorks video on YouTube, 1 minute 7 seconds" width="100%"></a>

You ask an agent such as Claude Code or Cursor for a deck, and it builds one over MCP from ready-made slides: titles, charts, tables, timelines, polls and more. The deck opens from a link. You present it in the browser, with notes and a timer in a second window or on your phone.

Guests scan a QR code or type a six-digit code, with no app and no account. They can:

- follow the slides on their own phone
- answer polls and add to word clouds
- ask questions, upvote other people's and send reactions
- read translated slides, and live subtitles of what you say, in their own language

It is open source under the [MIT licence](LICENSE), and you run it on your own server.

## Links

- [slideworks.app](https://slideworks.app) is the landing page, with a live sample deck.
- [docs.slideworks.app](https://docs.slideworks.app) is the user and admin guide.
- [Issues](https://github.com/slide-works/slideworks/issues) is the place for bugs and ideas.

To run your own server, follow the [quickstart](https://docs.slideworks.app/start/quickstart/). [docs/self-hosting.md](docs/self-hosting.md) lists every setting and covers connecting an agent.

## Run it locally

You need the .NET 10 SDK, Node.js 22 and pnpm.

Start the server in one terminal. The two variables give you an account to sign in with, so you don't need to set up Google sign-in:

```bash
export SLIDEWORKS_TEST_USER_EMAIL=dev@example.com
export SLIDEWORKS_TEST_USER_PASSWORD=slideworks-dev
dotnet run --project src/SlideWorks.WebApi
```

Start the web app in another:

```bash
cd src
pnpm install --frozen-lockfile
pnpm --dir SlideWorks.Client run dev
```

Open http://localhost:3000 and sign in with that email and password. The web app reloads as you edit it. Restart the server to pick up changes to the C# code.

To let a local agent build decks, connect it to the same address:

```bash
claude mcp add --transport http slideworks http://localhost:3000/mcp
```

That account is never an admin. To work on the admin pages, create a Google OAuth client with the redirect URI `http://localhost:3000/signin-google`, then set `SLIDEWORKS_GOOGLE_CLIENT_ID`, `SLIDEWORKS_GOOGLE_CLIENT_SECRET` and `SLIDEWORKS_ADMIN_EMAIL` (your Google email) before you start the server.

[docs/self-hosting.md](docs/self-hosting.md#development) has more on development, including running the phone app against your machine.

## Work on it

Create a branch, make your change and open a pull request to `main`. Run the tests for the part you changed first, from the repository root. CI runs everything.

```bash
dotnet test src/SlideWorks.WebApi.Tests --filter "FullyQualifiedName~Polls"   # server, one area
pnpm --dir src/SlideWorks.Client test                                         # web app; CI also runs lint, format:check and build
pnpm --dir src/SlideWorks.Core.Client run check                               # the code the web and phone apps share
```

The tests that drive a browser, and how to redraw their screenshots, are in [docs/browser-tests.md](docs/browser-tests.md).

[AGENTS.md](AGENTS.md) has the project layout and the house rules, for people as well as coding agents. [design](design) holds the designs and the [brand kit](design/brand/README.md). These pages explain how the parts work:

- [Presenting](docs/presenting.md), [the audience](docs/audience.md) and [live speech](docs/live-speech.md)
- [Looks](docs/looks.md), [templates](docs/templates.md) and [layouts](docs/layouts.md)
- [Realtime](docs/realtime.md), and [previews and share cards](docs/previews.md)

## Thanks

The projects that inspired SlideWorks are listed in [THANKS.md](THANKS.md).
