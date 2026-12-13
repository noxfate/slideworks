# SlideWorks brand

The logo and icons for every SlideWorks surface: the web app, the phone app, the docs site and the landing page. Start here for any task that needs an icon or a logo. The file names and sizes match the ScribeWorks brand kit, so either project's instructions work for the other.

![Overview: lockups, icons and colours on light and dark](overview.png)

The mark is the app store icon: a slide with a second one behind it and a yellow "live" dot, on a cobalt tile.

## Files

| File | Use it for |
|---|---|
| `logo/mark.svg` | The mark on light grounds |
| `logo/mark-dark.svg` | The mark on dark grounds: a brighter tile with a dark slide |
| `logo/mark-mono.svg` | One colour (`currentColor`), with the slides cut out. Inline SVG, print, stamps |
| `logo/favicon.svg` | The web app's `public/favicon.svg` (same drawing as `mark.svg`) |
| `logo/lockup-light.svg`, `logo/lockup-dark.svg` | Mark plus wordmark, for headers, the docs site and README banners |
| `logo/app-icon.svg` | Full-bleed square (no rounding; iOS and Android round it) |
| `logo/adaptive-icon-foreground.svg` | Android adaptive icon foreground: transparent, content inside the safe zone |
| `png/app-icon-1024.png` | The app icon at full size |
| `png/adaptive-icon-foreground-1024.png` | The Android foreground at full size |
| `png/splash-icon-1024.png`, `png/splash-icon-dark-1024.png` | Splash image: the slides without the tile |
| `png/apple-touch-icon-180.png`, `png/icon-192.png`, `png/icon-512.png` | Web app `<link rel="apple-touch-icon">` and a web manifest |
| `png/favicon-32.png`, `png/favicon-16.png` | Fallback favicons where SVG is not supported |
| `png/favicon.ico` | 16, 32 and 48 px in one file, for anything that asks for `/favicon.ico` |
| `png/lockup-*-104h.png` | The lockups as 2× PNGs (52 px tall on screen) for places that won't take SVG |
| `png/app-icon-{48,64,96,120,128,256,500}.png` | The app icon at standard sizes for other sites: 120 for the Google OAuth consent screen, 500 for GitHub, Slack and other avatars, the rest for integrations and extension stores |
| `png/social-card-1200x630.png`, `png/social-card-dark-1200x630.png` | Link previews (`og:image`, X, Slack, LinkedIn) |
| `overview.png` | The picture above |
| `build/` | `build.py` regenerates everything above |
| [`youtube/`](youtube/) | The YouTube channel art, with its own script |

Every SVG is plain shapes with the text outlined, so none of them needs a font installed.

The phone app doesn't read this folder. Its icons, including the iOS dark and tinted ones and the Android background and monochrome ones, are exported by `store/assets/export.mjs` from the same drawing (see [`store/assets/listing.md`](../../store/assets/listing.md)).

## Colour

There is no separate brand palette. The colours are the default theme's `--sw-*` tokens in `src/SlideWorks.Client/src/theme/tokens.css`, and `build.py` reads the wordmark, social card and swatch colours from there. The mark's own colours are in `store/assets/_shared/mark.js`.

## Using the logo

- Leave a quarter of the tile's width clear on every side.
- The smallest sizes are 16 px for the mark and 20 px tall for the lockup.
- Use `mark.svg` and `lockup-light.svg` on light grounds, `mark-dark.svg` and `lockup-dark.svg` on dark ones. The app icon files are the same in both.
- Don't recolour the tile, stretch it or add shadows or outlines.
- The name is one word, `SlideWorks`, with a capital W. The wordmark is Plus Jakarta Sans Bold.

## Rebuilding

The drawing is in `store/assets/_shared/mark.js`. After changing it, run both exports:

```bash
uv venv /tmp/brand-venv && VIRTUAL_ENV=/tmp/brand-venv uv pip install -r design/brand/build/requirements.txt
/tmp/brand-venv/bin/python -I design/brand/build/build.py --fonts /tmp/brand-fonts
cp design/brand/logo/favicon.svg src/SlideWorks.Client/public/favicon.svg
node store/assets/export.mjs app-icon android-icon
```

`build.py` needs node on the PATH. It downloads Plus Jakarta Sans and Inter (both SIL Open Font License 1.1, from github.com/google/fonts) into `--fonts` once, and stops if a PNG comes out at the wrong size.
