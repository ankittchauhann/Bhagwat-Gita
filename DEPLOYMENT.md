# Deployment Guide for Bhagavad Gita App

The app is a static site. `bun run build` pre-renders 722 pages, writes a shell page for every other address, copies the Gita data and generates the service worker, all into `dist/client/`. There are no serverless functions and no environment variables.

## What the build writes

- **722 pre-rendered pages:** `index.html`, `chapters.html`, `about.html`, `chapter/{1..18}.html` and `chapter/{c}/verse/{v}.html`. Each has its own title, description, canonical link and link-preview tags; a verse page also holds the verse, its transliteration and translation, so it reads without JavaScript.
- **`_shell.html`:** the app with no page content. It answers `/search`, `/saved`, offline navigation and any unknown address, which then shows "Page not found".
- **`sw.js`:** the service worker, written by `scripts/build-sw.ts` after `vite build`. Always build with `bun run build`; a bare `vite build` leaves it out.
- **`og/`:** the link-preview cards, 1200 × 630, one per chapter and one for the site. They are committed; redraw them with `bun run og` if the chapter names or the design change.

## Vercel (current host)

Pushing to `main` deploys automatically. `vercel.json`:

- installs from scratch with `rm -rf node_modules && bun install --frozen-lockfile`. Vercel restores `node_modules` from the last deployment, and Bun can drop a nested package when it installs over an old tree ([oven-sh/bun#7241](https://github.com/oven-sh/bun/issues/7241)). A clean install from the lockfile is what CI does, and it takes a few seconds;
- builds with `bun run build` and serves `dist/client`;
- turns on `cleanUrls`, so `/chapter/2/verse/47` serves `chapter/2/verse/47.html` and `.html` addresses redirect to the clean ones;
- rewrites every other path, except `/data/`, `/images/`, `/assets/` and `/og/`, to `/_shell`. Vercel serves an existing file before it applies a rewrite, so pre-rendered pages are never replaced by the shell, and a missing data or image file is a real 404;
- serves `/data/*` with `Cache-Control: public, max-age=31536000, immutable`;
- serves `/sw.js` and `/manifest.webmanifest` with `max-age=0, must-revalidate`, so browsers find a new version straight away.

Vite 8 needs Node.js 20.19+ or 22.12+ during the build; Vercel's default Node version is newer. If the project settings pin an older one, change it to 22.x.

Because data files are cached for a year, change the folder name and `DATA_VERSION` in `src/lib/dataPaths.ts` (for example `v2` → `v3`) whenever `bun run data` produces different files. Adding new files (as Phase 7 added `lang/`, `script/` and two search files) needs no change. Changing existing ones does, and that includes updating a pinned Wikisource revision in `scripts/translation-sources.ts`. Readers' saved chapters live in caches named after that version (`gita-text-v2`, `gita-commentary-v2`); the app deletes the old ones on its next start, and readers download again.

## Offline and updates

The service worker precaches the app's scripts and styles, the shell, the Devanagari and Latin fonts, `chapters.json`, `credits.json`, `sizes.json`, the icons and the manifest. A script font (Tamil, Gujarati and so on) is kept the first time a reader's page shows it. A reader's language files are kept like chapters, and the chapter downloads include them. A reader's first visit gets the pre-rendered page; once the worker is installed, every page opens from the cached shell, online or offline, and reads saved chapters from Cache Storage. After a deploy, open readers see "A new version of the reader is ready · Reload"; installed apps also check for a new version every hour.

## Checking a preview before merging

Open the Vercel preview for the pull request and check:

- `curl -s <preview>/chapter/2/verse/47 | grep -o '<title>[^<]*'` prints `<title>Bhagavad Gita 2.47 · Sankhya Yoga · Shrimad Bhagavad Gita`, and the HTML contains `og:image` pointing at `/og/chapter-2.png`;
- `/chapter/2/verse/47.html` redirects to `/chapter/2/verse/47`;
- `/chapter/2?verse=47` ends at `/chapter/2/verse/47`;
- `/search?q=2.47` shows "Go to verse 2.47", and `/saved` opens;
- `/chapter/99` and `/no-such-page` show "Page not found";
- `/data/v2/nope.json` returns 404, not the shell;
- `/og/chapter-2.png`, `/sitemap.xml`, `/manifest.webmanifest` and `/sw.js` load.

Canonical links and preview images always point at the production domain, so a preview's cards only appear once it is live. After the merge, paste a verse link into WhatsApp or X, or run it through a link-preview checker, to see the card.

Then check offline once: open `/chapter/2`, turn on airplane mode, reload, and open `/chapter/2/verse/47`. In Chrome DevTools → Application → Manifest there should be no installability warnings.

## One-time cleanup after the RapidAPI removal

The app no longer calls RapidAPI. If not done yet:

1. Revoke the RapidAPI key in the RapidAPI dashboard.
2. In Vercel → Settings → Environment Variables, delete `RAPIDAPI_HOST`, `RAPIDAPI_KEY` and `RAPIDAPI_BASE_URL`.
3. Delete the local `.env` and `.env.local` files that held the key.

## Other static hosts

Serve `dist/client/`. Map a clean address to its `.html` file (`/chapter/2` → `chapter/2.html`, `/` → `index.html`), and answer everything else outside `/data/`, `/images/`, `/assets/` and `/og/` with `_shell.html` and status 200. `bun run serve` does exactly this and is a working reference.

If the domain changes, update `SITE_URL` in `src/lib/site.ts` and the URL in `public/robots.txt`, then run `bun run data` to regenerate the sitemap and `bun run build` to re-render the pages.
