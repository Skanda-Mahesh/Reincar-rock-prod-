# Handoff: making the website live

Written 20 November 2026 and checked against the live setup on that day.

| Address | What it shows |
|---|---|
| https://reincarock.surgeculture.com | The REINCAROCK site (this repo) |
| https://surgeculture.com and https://www.surgeculture.com | The Surgeculture landing page, where visitors choose Slaughter Fest or Reincarock (separate `surgeculture` Worker, repo `kevin27roy/surgeculture`) |
| https://slaughterfest.surgeculture.com | The Slaughter Fest site (repo `S0M-007/SlaughterFest2026`, with its own instructions in its README) |

## The short version

**Whatever is on the `main` branch on GitHub is the live site.** Merging or pushing a change into `main` publishes it
to reincarock.surgeculture.com automatically, about a minute or two later. There is nothing else to
click, build or upload.

1. Change the files in `dist/` on a branch.
2. Open a pull request on GitHub and merge it into `main`.
3. Wait for the green **Workers Builds: reincarock** check on the merge commit, then refresh the site.

## What you need

- **GitHub:** write access to the private repo
  [Skanda-Mahesh/Reincar-rock-prod-](https://github.com/Skanda-Mahesh/Reincar-rock-prod-). Skanda-Mahesh is the admin;
  S0M-007, kevin27roy and SubramanyaJ have write access. Ask Skanda to add anyone new.
- **Git and Node.js** (tested with Node 22). That's enough to preview and test the site. Run `npm ci` once only if
  you'll ever deploy by hand (it installs Wrangler).
- **Cloudflare** (account "Skandamahesh2005@gmail.com's Account"): not needed for normal releases. Only needed to
  read a build log, roll back from the dashboard, or change DNS.

## Making a change live, step by step

```bash
git checkout main
git pull
git checkout -b my-change
```

1. Edit the files in `dist/`. That folder *is* the website: there's no build step and no source folder.
2. Preview it locally:
   ```bash
   npm run preview
   ```
   Then open http://localhost:4173. For a phone-sized frame, open http://localhost:4173/_preview/mobile. Add
   `?reduced-motion` to see the site with animations off.
3. Run the checks:
   ```bash
   npm test
   ```
   ```bash
   npm run check:release
   ```
   `npm test` runs 27 tests, all passing on `88b2ac3`. `check:release` confirms every file the page links to exists.
4. Commit, push the branch, and open a pull request into `main` on GitHub.
5. **Merge the pull request. That's the moment it goes live.** Cloudflare picks up the new `main` commit, publishes it,
   and posts a **Workers Builds: reincarock** check on that commit in GitHub. The last two releases took 68 and 77
   seconds from push to live.
6. Open https://reincarock.surgeculture.com and check the change. The site is served with `max-age=0`, so a normal refresh
   shows the new version; no cache to clear.

`main` isn't protected, so anyone with write access can also push or edit straight to `main` (including in GitHub's
web editor), and it goes live just the same. Pull requests are safer because they give someone a chance to look first.

## Undoing a bad release

- **Fastest:** in the Cloudflare dashboard, open the
  [reincarock Worker](https://dash.cloudflare.com/8386b6df8cba4ddffad44f2a520d82a5/workers/services/view/reincarock/production),
  go to its deployments and roll back to the previous version. This takes effect straight away, but the next push to
  `main` publishes `main` again, so also do the next step.
- **Through GitHub:** open the merged pull request and click **Revert**, then merge the revert pull request (or run
  `git revert` on `main` and push). It's live again a minute or two later.

## How it's wired

| Part | Setup |
|---|---|
| Hosting | Cloudflare Worker `reincarock` (`wrangler.jsonc`), serving the static files in `dist/`. A five-line script, `worker.js`, runs first on every request: it forwards the bare domain and serves the site for everything else |
| Auto-deploy | Cloudflare Workers Builds, connected to this GitHub repo; production branch `main` |
| Domains | `reincarock.surgeculture.com`, attached to this Worker as a custom domain (`routes` in `wrangler.jsonc`). `surgeculture.com` and `www` belong to the `surgeculture` landing-page Worker, and `slaughterfest.surgeculture.com` to the `slaughterfest` Worker |
| Bare domain | No longer handled here: the landing page Worker serves it (see the `kevin27roy/surgeculture` repo). The old forward in `worker.js` is unused |
| Old copy | A Worker called `reincar-rock` (hyphenated) still holds an October copy of the site with no address attached. It's unused and can be deleted from the dashboard |
| DNS | On Cloudflare (nameservers `eugene.ns.cloudflare.com` and `monika.ns.cloudflare.com`). Changes are made in the Cloudflare dashboard only |
| Email | Google Workspace, through the domain's MX records. **Never change those.** |
| Security headers | `dist/_headers` |
| Kept off the site | `dist/.assetsignore` keeps `.openai/` (old hosting config) out of the public site |

## Things that trip people up

- **Everything in `dist/` is public.** Never put a password, API key or token in it.
- **Don't run `npm run deploy` (`wrangler deploy`) from a branch.** It skips GitHub and publishes your local files
  straight to the live site, and the next `main` build silently overwrites it. Only use it in an emergency. It needs
  `npx wrangler login` first; the saved login on Soumil's laptop has expired.
- **Pushing any other branch also starts a Cloudflare build.** It doesn't touch the live site. The last one, on
  `redesign/ash-and-ember` on 15 October, shows a red ✗ on GitHub; the reason is only in Cloudflare's build log.
- **Never add Git submodules.** An orphaned one stopped Cloudflare from checking out the repo before (fixed by Kevin in
  `1e7d706`).
- The `.tar.gz` files in the repo root are old snapshots. They aren't what's deployed.
- Longer background notes: `DEPLOYMENT.md` (Kevin) and `BRAND-REVISION.md`.

## Live right now and worth acting on (as of 20 November)

The event was on 15 November, but the live site is still selling it:

- **ROCK150 promo bar:** still shown to every visitor, because it has no end date.
- **Book tickets buttons:** all four still link to the Skillbox event page, next to a countdown that says
  "THE EVENT DATE HAS PASSED."
- **Meta Pixel:** every click on those buttons still counts as a checkout (`InitiateCheckout`). If any Meta ads are
  still running and optimising for that, they're paying to send people to a past event. Pause them in Ads Manager.

Each of these is an ordinary change released the way described above:

- **End the promo:** in `dist/js/promo-config.js`, set `expiresAt` to a past time in exactly this form:
  `'2026-11-15T23:59:59+05:30'`. Any other format also hides the bar, so check it after release. The code itself is
  set up in Skillbox, so close it there too; the site only advertises it.
- **Change the Book tickets buttons:** the four links have the class `ticket-link` in `dist/index.html`. If the ticket
  URL ever changes, also update `TICKET_PATH` in `dist/js/meta-pixel.js`, or clicks stop counting as checkouts. The
  tests catch a mismatch.
- **Meta Pixel ID** (`946873358077898`) appears in three places: `dist/js/meta-pixel.js`, the `<noscript>` image in
  `dist/index.html`, and `scripts/test-checkout-tracking.mjs`. The Pixel only runs on the live domain, never on
  localhost.
- **Facebook domain verification:** a `<meta name="facebook-domain-verification">` tag at the top of
  `dist/index.html`. Meta reads it from the homepage of `surgeculture.com`, which now forwards to Slaughter Fest, so
  Meta may stop finding it. Switch the domain to DNS TXT verification in Meta Business settings (it gives a TXT
  record to add in the Cloudflare dashboard's DNS page), then this tag is no longer needed.

## Open questions

- Who owns the Meta ad account and Pixel, and are any ads still running?
- What should the site say now that the event is over, and does it stay up until the next edition?
