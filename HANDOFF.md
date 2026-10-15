# Handoff: Soumil's Mac session, 14–15 October 2026

Context for picking this project up on another machine with Claude Code. Read this together with
`BRAND-REVISION.md` and `DEPLOYMENT.md` (Kevin's notes from 15 October), which describe the current site
in detail. This file covers what was investigated on the Mac and what is still open.

## Setup on a new machine

- The repo is private. Use the personal GitHub account **S0M-007** (soumils@gmail.com). The work account
  (soumilkumar-tinubu) can't see it. With both logged in: `gh auth switch --user S0M-007`.
- Commits here are authored as `Soumil Kumar <soumils@gmail.com>`. If the machine's global git identity is
  the work one, set this repo's identity locally (`git config user.email soumils@gmail.com`).
- Run locally: `npm run preview`, then open http://localhost:4173 (`?reduced-motion` gives the static version;
  `/_preview/mobile` is a phone-width frame). There is no build step; the site is `dist/`.
- **Pushing to `main` deploys the live site** (surgeculture.com, via the Cloudflare build connected to `main`).
  Work on a branch and merge only when a release is intended.
- Branches: `main` is production. `redesign/ash-and-ember` is Soumil's working branch. On 15 October it was
  fast-forwarded to `main` (ac86ed8) and this file was added on top.

## What happened on 15 October

1. **Pulled the latest.** PRs #1–#4 from `redesign/ash-and-ember` had been merged into `main` and deployed to
   surgeculture.com. Changes since the first redesign: static hero (phoenix logo + sun rays, no WebGL), sound,
   venue and FAQ sections dropped, Hindi removed, custom cursor removed, Meta Pixel added, Cloudflare deploy set up.
   Some local performance tweaks from 14 October (lineup film strip off, hero intro skipped, cursor off, shorter
   reveal delays) conflicted with this and were **dropped** at Soumil's request. Nothing from them is in the repo.

2. **"Why is it slow on Mac?" Investigated, no code changed, parked.** Measured with Playwright driving real Chrome
   on Soumil's M5 MacBook Pro (Retina, 120 Hz):
   - Rendering is fine: a steady 120 fps (8.3 ms frames) through the whole page, including the lineup.
     Low Power Mode was off and Chrome's power settings were on defaults.
   - Live site, first visit with an empty cache: loads in ~1.3 s (1.8 MB), then three 0.1–0.3 s freezes while
     scrolling as each section is drawn for the first time. None of them came from JavaScript or layout.
   - What makes it *feel* slow:
     - The hero is blank for ~1.2 s; the header and buttons finish appearing at ~2.5 s
       (animation delays in `dist/css/hero.css`).
     - The pinned lineup film strip is ~6,100 px, about 7 screens of scrolling for 4 bands
       (`wantsFilm` in `dist/js/lineup.mjs`).
     - The film strip's sideways pan is smoothed (`damp(x, target, 9, dt)`), so it trails a Mac trackpad by
       ~0.1–0.3 s. On a Windows mouse wheel that isn't noticeable.
   - Soumil said to leave these alone for now.

3. **"On Windows the logo's tail doesn't go through the middle." Explained, no code changed, parked.**
   - The layout that runs the tail between the two text columns only applies at
     `@media (min-width:1000px) and (min-height:600px)` (`dist/css/hero.css`).
   - A typical Windows laptop (1920×1080 at 150% scaling, minus taskbar and browser toolbars) gives ~1280×580,
     so it gets the stacked phone-style layout: the logo shrinks to ~312 px and the tail ends above the text.
   - Quick check: press F11 (full screen). Possible fix: lower the 600 px height cutoff, then check the text still
     fits beside the smaller logo.

4. **Brand feedback from the bands and stakeholders arrived (full text below).** Soumil audited the site as of
   1f55584 against it and parked the rework. Kevin then pushed 4 commits to `main` (abf4555..ac86ed8) that address
   most of it. See the status below.

5. Switched `gh` between the work and personal accounts. Ended on S0M-007.

## Brand feedback: status as of ac86ed8

| Feedback | Status |
|---|---|
| Official logos only, no brand names typed in a font | REINCAROCK and Catalyst Studio use official images. **Surgeculture is still typed text** (`<span>Surgeculture</span>`) because no logo has been supplied. |
| Strict palette, no other colours | Mostly done (22 colour values, down from 188). **Two mismatches:** `dist/styles.css` uses `#ddbbb4`, but the brief says `#cdbbb4` (probably a typo); and a charcoal `#0e0a08` canvas was kept deliberately for the dark feel, which is a seventh colour. Confirm both with the stakeholders. |
| Brand typography | Fonts identified: **Bigerside Expanded** (display) and **Galano Grotesque** (supporting). **Font files not supplied**, so Anton and DM Sans render as fallbacks. Add the files and swap the `local()` sources in `dist/css/brand.css`. |
| Consistent visual style | Partly. Shared rules live in `dist/css/brand.css`; sections were softened, but each still has its own treatment. |
| One consistent Book Tickets button | Done: all four use the same size, clay fill and type. |
| Clear brand hierarchy | Production credits are separated from partners with role labels. **The SurgeCulture/"SF" relationship is still unconfirmed.** |
| Sponsorship readiness | Not addressed. There's no sponsor section and no contact has been given. |

### Still needed from Soumil or the stakeholders

1. The SurgeCulture logo files, and what **"SF"** means. It comes from the stakeholders and isn't defined
   anywhere in the repo. It's possibly SurgeCulture, but that's unconfirmed.
2. The Bigerside Expanded and Galano Grotesque webfont files (licensed).
3. Confirmation of `#cdbbb4` vs `#ddbbb4`, and whether the charcoal background is allowed.
4. Whether to add a "Partner with us" sponsor section, and the contact to show in it.
5. The main website this page will be integrated into (a link or screenshots), to match its content style.

### The feedback, as received on 15 October

> Do not recreate logos using website typography. please use only the official logo.. no fonts at all to write
> brand names..
>
> Use the official brand assets (same as Catalyst/reincarock/SF). The website must follow the existing brand
> identity, including the official logo, colour palette and typography... etc... The festival aesthetic can be
> experimental, but it must be an extension of the existing brand, not a replacement for it
>
> 1. Reincarock and Catalyst Studio are written in random fonts.... Please replace with the brand's official logos.
> 2. Colours don't match the official brand colours. Not with catalyst/SF/Reincarock. But this page will be
>    integrated on the main website. So can't use random colours.
> 3. Multiple fonts and styles are being used.
> 4. Visual style is not consistent across sections.
> 6. Book Tickets" appears in different styles/colours across sections. Main CTA design needs consistency..
> 7. The brand hierarchy between Reincarock, SurgeCulture, Catalyst Studio, venue and partners is not clear.
>
> The website looks really great as a live show/event landing page.. but it'll be integrated in our main website.
> So I feel we need to prioritise brand recognition, event credibility, audience experience, conversion nd
> sponsorship readiness over visual experimentation and typography...
>
> Catalyst, SF nd Reincarock are all interconnected brands within the same ecosystem... nd we are now actively
> planning to approach sponsors. So, that distinction and brand relationship needs to be very clear on the
> website..... So we have to maintain a similar font, content style, visuals and most importantly the same
> colour palette..
>
> stick strictly to these colours across the entire website... No additional colours..
> `#641818` `#cdbbb4` `#cbc6a8` `#7e2020` `#c18350` `#591212`

## Brand assets on hand

- REINCAROCK phoenix logo: from the organisers' PSDs (`Reincarock Art.psd`, `website elements.psd`; the PSDs
  are not in this repo), used as `dist/assets/reincarock-logo*.webp`. The poster reference is `Assets/reincarrock-instagram-poster-reference.png`.
- Catalyst Studio: `Assets/Catalyst Logo.png` (8334 px, transparent).
- Gigman Media: `dist/assets/partners/gigman-media.png`. The Humming Tree and Skillbox logos are in `dist/assets/partners/`.
- Missing: SurgeCulture/SF logo, brand font files.
