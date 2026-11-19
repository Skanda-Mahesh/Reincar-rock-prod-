# Deployment handoff

The current website is the `dist/` directory. There is no build step.
Wrangler publishes that directory to the `reincarock` Worker, which serves it at
`reincarock.surgeculture.com`. The same Worker answers for `surgeculture.com` and
`www.surgeculture.com` and forwards them to the next festival's site (`worker.js`).
All three hostnames are custom domains in `wrangler.jsonc`.
Production is connected to this repository's `main` branch. Push the reviewed
commit to `origin/main` to trigger the existing production deployment.

## Repository checkout

This project does not use Git submodules. An unused `site` gitlink previously
pointed to another repository commit without a corresponding `.gitmodules`
entry. Cloudflare stopped during repository cloning with "error occurred while
updating repository submodules", before running any build or deploy command.
The unused gitlink has been removed; the current website remains in `dist/`.
`git submodule status` should succeed with no output on a clean checkout.

## Outstanding brand inputs

The current design can be deployed exactly as shown in localhost, but two items
from the original brand brief are still awaiting supplied assets/information:

1. Actual **Bigerside Expanded** and **Galano Grotesque** webfont files. The page
   currently uses self-hosted Anton and DM Sans fallbacks. Family names alone do
   not install the fonts for visitors. Add the licensed files, replace `local()`
   in `dist/css/brand.css` with their URLs, then review desktop/mobile line breaks.
2. Official **Surgeculture/SF** identity assets and confirmed relationship wording.
   REINCAROCK and Catalyst Studio use supplied official logos. Surgeculture uses
   the bold producer credit requested later; no SF relationship has been invented.

The charcoal canvas is intentional, following the request to retain the earlier
dark scheme. The six supplied brand colours are used for interface colours.

## Revision audit

| Requested revision | Release status |
| --- | --- |
| Official event and Catalyst Studio logos | Implemented using supplied artwork |
| Official main/pair typography | Pending actual font files; Anton/DM Sans currently render |
| Surgeculture/SF official identity and ecosystem relationship | Pending supplied assets/wording; bold Surgeculture producer credit is implemented |
| Supplied palette and earlier dark feel | Implemented, with the specifically requested charcoal canvas |
| Consistent, eye-catching Book tickets actions | All four use the same clay colour, size and typography |
| Ticket surfaces should not look pink | Cream surfaces and detachable stubs |
| Clear production and partner hierarchy | Separate production and partner groups with role labels |
| Cleaner rugged section boundaries | Straight subtle ticket-section rules |
| Orange/brown sun instead of white | Clay-tinted hero artwork |
| Animated mobile menu and sun | Implemented; reduced-motion mode remains static |
| Bold Surgeculture footer text | Implemented |
| Ragas and riffs, loud headline | Implemented |
| More visible artist background stamps | Subdued clay at 18% opacity |
| Very light sun/stamp artwork behind final tickets | Implemented with static background layers |
| Better ticket-logo integration | Larger wine-ink logo on cream, without the boxed rectangle |
| Lightweight without image quality loss | Lossless logo sources; identical decoded RGBA pixels; offscreen animation callbacks sleep |
| Desktop and mobile previews | Available locally; one responsive production site |

## Validation completed on 15 October 2026

- Six animation tests and all JavaScript syntax checks pass.
- Static release audit: 56 public files, 71 resolved local references, four
  consistent booking actions, and no missing asset or fragment references.
- The four optimized logos decode to identical pixels as the original PNGs.
- Desktop/390px/360px browser checks: no horizontal overflow; consistent clay
  booking buttons; cream tickets; working mobile menu, Escape and sun reveal.
- No page console errors observed in the direct localhost browser audit.
- The live Skillbox destination shows REINCAROCK 2026, 15 November 2026 at
  The Humming Tree, Bengaluru, matching the site.
- Cloudflare Wrangler 4.151.0 deployment dry run passes for the current assets.

This is technical readiness for the accepted preview. The two pending brand
inputs above have not been supplied; deployment uses the documented fallbacks.

## Validate and deploy from Git

Use the locked dependencies and current working files:

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run check:release
npx.cmd wrangler deploy --dry-run
```

The current preview, including the documented font fallbacks, was accepted for
deployment. Commit the reviewed site and required web assets, then push:

```powershell
git push origin main
```

The connected Cloudflare build publishes the change. Check the live site after
that deployment finishes. For a separate direct CLI deployment, use:

```powershell
npm.cmd run deploy
```

Direct Wrangler deployment requires a Cloudflare login. The Git-connected
production workflow uses its existing configured access. Keep authentication
outside the public assets.

## Deployment package

`reincarock-site.tar.gz` contains the current public `dist/` files, including
the three-band lineup, for static hosting. For the configured Cloudflare Worker,
use the repository and commands above.

`Assets/`, Photoshop originals, `private/`, `tmp/`, development dependencies,
audit scripts and the local phone preview wrapper are outside `dist/` and are
not published by the configured Worker. One responsive production URL serves
desktop and phones; `/_preview/mobile` is a local review tool only.

See `BRAND-REVISION.md` for the revision history and `tmp/brand-review/` for
the release audit and visual verification evidence.
