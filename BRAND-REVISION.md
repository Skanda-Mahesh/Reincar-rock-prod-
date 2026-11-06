# Local brand revision preview

Run `npm run preview`, then open:

- Desktop: http://localhost:4173/
- Mobile preview: http://localhost:4173/_preview/mobile

The mobile preview embeds the same responsive site in a phone-width frame.
The wrapper lives in `.claude/`, outside the production assets. Production keeps
one responsive URL. Both review links use normal motion; the sun reveals on load.
The server reads the editable `dist/` directory directly. Refresh after edits.
`?reduced-motion` provides the static version for reviewing all sections.
Production deploys through the repository's connected `main` branch. The current
preview, including its documented font fallbacks, was accepted for deployment.

## Colours

The approved palette is centralized in `dist/styles.css`:

| Colour | Role |
| --- | --- |
| `#641818` | Wine accents and print details |
| `#ddbbb4` | Supporting text outside ticket sections |
| `#cbc6a8` | Main text, paper, ticket surfaces and button hover states |
| `#7e2020` | Burgundy panels and accents |
| `#c18350` | Ticket buttons, decorative rules and focus indicators |
| `#591212` | Deep burgundy, ticket panel and ink on paper |

After reviewing the initial red sample, the user requested the previous dark feel.
The original charcoal `#0e0a08` is therefore retained as the main canvas.
Hero, header and footer logos, and photographs, retain their supplied colours. The sun artwork uses a
subtle clay-colour SVG filter and screen blend so its opaque background does not
form a rectangle. Its original bitmap is unchanged. The ticket section's
zigzag separators have been replaced with straight, subdued clay rules.
The three artist background stamps use the approved clay colour at 18% opacity
with normal blending, producing a visible but subdued brown against charcoal.
The final ticket section also reuses the sun and bull stamp as very faint, static
clay-coloured background layers behind the content, with mobile positioning.
The official ticket logo is now larger and printed directly on the cream stock
in approved wine ink through a ticket-only SVG colour filter. Its supplied image
and silhouette are unchanged; the former burgundy rectangle and padding are gone.
The mobile stamp sits above the logo to keep its wings clear. Other logos retain
their original colours.

Shared button, typography, surface and credit rules are in `dist/css/brand.css`,
loaded after the existing section styles. All four ticket actions use the same
52px height, typography, clay fill, charcoal text, deep burgundy border and arrow.
Buttons use a cream hover/focus state, with charcoal labels for contrast.
Ticket cards and detachable stubs
use cream surfaces; they do not use the blush/pink palette colour.

## Typography: files still needed

- Main / display font: **Bigerside Expanded**.
- Supporting font: **Galano Grotesque**.

Neither font file was supplied in the repository or found in installed fonts.
The stylesheet declares local copies of these families, followed by self-hosted
Anton and DM Sans fallbacks. It does not download a demo font or make missing
webfont requests. The preview currently renders the fallbacks on this computer.

When the official webfont files are supplied, add them to `dist/assets/`, replace
the corresponding `local()` source declarations in `dist/css/brand.css` with
the real URLs, and review heading widths and line breaks before deployment.

## Assets and brand relationships

- REINCAROCK uses the supplied image logo in the hero, header, ticket and footer.
- Catalyst Studio uses the existing official logo image.
- Production credits are separate from venue, media and ticketing partner credits.
- Surgeculture remains a plain producer credit. Its official logo, and any
  separate SF identity or relationship, still need to be supplied/confirmed.
- Its producer credit now uses the bold display family, as requested.
- The Photoshop originals remain outside the public `dist/` directory.

Inspected the added `visual assets/website elements.psd` (14 layers, including two
REINCAROCK logo layers, sun artwork and previous layout references) and
`visual assets/Reincarock Art.psd` (8 layers, including the four seal illustrations).
The current site already uses the corresponding logo, sun and seals. No
Surgeculture/SF logo or font file was present in either document.

Inspection exports and screenshots are in `tmp/brand-review/`. Original PSDs
were not modified. The two existing tarballs are historical snapshots; the
localhost preview and Cloudflare configuration use `dist/` directly.

## Current copy and motion

The festival headline reads **Ragas and riffs, loud**, with the existing print
layout and entrances. The mobile menu keeps its sliding label and rotating icon,
with a short spring on open/close and tap feedback. Reduced motion stays static.
The mobile sun uses the same ray reveal as desktop, starts when its hero is
visible and replays when returning to the top. Its short frame loop is cancelled
when it leaves the screen; the desktop entrance is unchanged.

## Lossless performance changes

The three band logos have same-dimension, lossless WebP sources with original PNG
fallbacks. Pillow verified every decoded RGBA byte against each original:
614,640 bytes becomes 267,664 bytes per complete set of logo downloads, a 56.5%
reduction. Original images and Photoshop files remain intact. No photograph was
recompressed or resized. `scripts/optimize-public-logos.py` reproduces the check.

Story and ticket animation callbacks now unsubscribe from the shared frame loop
while their sections are off screen. Visible animation calculations are unchanged.
`node --experimental-vm-modules --test scripts/test-visible-frames.mjs scripts/test-hero-reveal.mjs`
checks offscreen sleep/resume, tab visibility, the IntersectionObserver fallback,
mobile sun replay, the image-decode race, desktop behavior and reduced motion.

Before the separately requested headline, footer and menu changes, desktop and
mobile DOM layout snapshots and decoded viewport screenshots matched exactly
before/after these optimization changes. Evidence is in `tmp/brand-review/`.

Final validation: six animation tests pass; JavaScript syntax and `git diff --check`
pass; the responsive layout was reviewed at desktop, 390px and 360px widths.
Wrangler 4.151.0 `deploy --dry-run` successfully scanned the assets directory and
validated the static Worker package on 15 October 2026. The release audit checks
56 public files and 71 local references. These preparation checks did not publish.
Official font files remain pending, as described above.
See `DEPLOYMENT.md` for the revision audit, remaining brand inputs and current
release/deployment instructions. The fresh static release is in `release/`.
