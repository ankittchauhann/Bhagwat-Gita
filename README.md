# Shrimad Bhagavad Gita

A free reader for the Bhagavad Gita, verse by verse: all 18 chapters and 701 verses in Sanskrit, with transliteration, word meanings, translations in English, Hindi, Tamil and Gujarati, and sixteen commentaries. It reads on a phone or a laptop, keeps working offline, and has no ads, accounts or tracking.

**Live:** [bhagwat-gita-iota.vercel.app](https://bhagwat-gita-iota.vercel.app)

The redesign, its decisions and the evidence for each phase are in [REDESIGN_ACTION_PLAN.md](REDESIGN_ACTION_PLAN.md).

## What it does

- **One verse per page**, at its own address (`/chapter/2/verse/47`). The Sanskrit is set half-verse by half-verse in Tiro Devanagari Sanskrit and closed by a red ॥ २.४७ ॥ marker, as in manuscripts, with the speaker on every verse.
- **Moving around:** previous and next across chapter boundaries (2.72 → 3.1), swipe on a phone, ← and → on a keyboard, and a grid of the chapter's verses with read verses marked. Once a chapter has loaded, moving between its verses makes no network request.
- **Study sections**, each remembered open or closed: transliteration (IAST), word meanings, five English and two Hindi translations chosen by name, and sixteen commentaries in English, Hindi and Sanskrit, loaded only when opened.
- **Your language** (Reading settings) sets the second translation and the script of the Sanskrit verse in one choice:
  - **Hindi:** the Hindi translations; the verse stays in Devanagari.
  - **Tamil:** Subramania Bharati's translation, with the verse in Tamil script.
  - **Gujarati:** Gandhi's *Anasaktiyoga*, with the verse in Gujarati script.
  - **Bengali, Assamese, Kannada, Malayalam, Odia and Telugu:** the verse in that script, until a translation is found.
  - A switch keeps the verse in Devanagari. Chapter pages show the translator's own summary.
- **Wide screens use the width.** From 1024 px the reader shows a chapter ruler, a wide manuscript leaf, English and Hindi side by side, then commentary and word meanings.
- **Home:** a title card beside manuscript pages of the Gita, "Start reading" or "Continue at 2.47", today's verse (the same for everyone on a given day, in order through all 701), and the contents in the traditional three groups of six chapters.
- **Chapter list and chapter pages** with your progress, how many verses each speaker has, and the summary in English or Hindi.
- **Search** (`/search`): type a reference (`2.47`, `2 47`, `ch 2 v 47`, `२.४७`, `૨.૪૭`) to go straight to it, or words to search the English translations and transliteration. Devanagari searches the Sanskrit and Hindi; Tamil and Gujarati search Bharati's and Gandhi's translations; Sanskrit typed in another Indian script is searched too. Press `/` anywhere to search.
- **Saved verses** (`/saved`) with notes of your own, **Share** and **Copy** on every verse, and a reading streak. Everything stays in this browser.
- **Offline and installable:** every chapter you open stays on the device; whole chapters or all commentaries can be downloaded with their real sizes; the app installs on Android, iPhone and desktop and says when a new version is ready.
- **Accessible:** WCAG 2.2 AA checked with axe in both themes, full keyboard use, verse changes announced to screen readers, `lang` on every Sanskrit, Hindi and IAST passage, and reduced motion honoured.

## How it is built

- **React 19** and **TypeScript**, with **TanStack Router** file routes.
- **TanStack Start** pre-renders every public page to static HTML at build time: the home page, the chapter list, About, 18 chapters and 701 verses, 722 pages in all. Each page carries its own title, description, canonical link and link-preview tags, and the verse page holds the verse and its translation, so search engines and link previews need no JavaScript. Search, Saved and any unknown address are answered by a small shell page (`_shell.html`) that the app fills in the browser.
- **Zustand** holds only what the reader chooses or has read (preferences, history, saved verses). Stores start from their defaults so the pre-rendered HTML matches the first render, then load what is saved in the browser.
- **Tailwind CSS 4**, with the colour and type tokens in `src/styles.css`, and our own base components in `src/components/ui/`.
- **Workbox** generates the service worker after the build (`scripts/build-sw.ts`).
- **Vite 8**, **Bun**, **Biome**, **Vitest** and **Playwright**.

There is no server: the build output is a folder of static files.

## Data

The text is built once from a pinned commit of the open [gita/gita](https://github.com/gita/gita) dataset and committed to `public/data/v2/`:

```text
public/data/v2/
  chapters.json                      # 18 chapters: names, meanings, English and Hindi summaries
  chapter/{1..18}.json               # every verse: speaker, Sanskrit lines, transliteration, word meanings, 7 translations
  commentary/{chapter}/{verse}.json  # 16 commentators, loaded only when the reader opens commentary
  credits.json                       # counts, speakers, translators and commentators
  sizes.json                         # bytes of each chapter file and its commentaries (download sizes)
  search/latin.json                  # search text: English translations and transliteration
  search/devanagari.json             # search text: Sanskrit and Hindi translations
  lang/{ta,gu}/{1..18}.json          # Tamil and Gujarati translations and chapter summaries, with their sizes in lang/sizes.json
  script/{script}/{1..18}.json       # the Sanskrit in eight scripts, with their sizes in script/sizes.json
  search/tamil.json, gujarati.json   # search text: each translation and the Sanskrit in its script
public/sitemap.xml                   # 722 URLs
public/og/                           # link-preview cards: one per chapter and one for the site
public/images/                       # six Wikimedia Commons pictures (CC BY-SA 4.0), resized only
```

- `bun run data` downloads the pinned source, rebuilds these files and validates them: 18 chapters, 701 verses, 7 translations per verse, every commentary file present, every chapter opening with a speaker line.
- Formatting only, never wording: each verse is split into its half-verse lines, the closing `।।2.47।।` becomes the red marker, the "… उवाच" speaker line is lifted out, and the reference that opens the Hindi translations is dropped.
- **Tamil and Gujarati** come from fixed revisions of Wikisource, pinned in `scripts/translation-sources.ts`:
  - Bharati's translation: 18 pages.
  - Gandhi's *Anasaktiyoga*: 183 proofread scan pages.
  - Slips in the transcription are corrected only through the reviewed list there; anything else stops the build.
  - Gandhi's notes are left out. His grouped verses keep their passage on every verse they cover.
- **The other scripts** are converted from the Devanagari by `scripts/verse-scripts.ts`, following each script's printing.
- `bun run data:check` validates the committed files offline; CI runs it on every push.
- The files are served with a one-year immutable cache, so **bump `DATA_VERSION` in `src/lib/dataPaths.ts`, and the folder name, whenever the data changes.**

The pre-rendered pages read the same files at build time. In the browser, `src/lib/gitaData.ts` caches each file in memory and keeps chapter and commentary files in Cache Storage for offline reading.

## Getting started

You need **Bun 1.2+** and **Node.js 20.19+ or 22.12+** (Vite 8 runs on Node). No API key or environment variables are needed.

```bash
git clone https://github.com/ankittchauhann/Bhagwat-Gita.git
cd Bhagwat-Gita
bun install
bun run dev            # http://localhost:3000
```

## Scripts

```bash
bun run dev            # Development server on port 3000
bun run build          # Pre-render 722 pages and the shell into dist/client, then write the service worker
bun run serve          # Serve dist/client the way Vercel does (clean URLs, the shell, gzip) on port 4173
bun run budgets        # Check the first-load size of four pre-rendered pages (run after build)
bun run og             # Redraw the link-preview cards in public/og/ (uses Playwright's Chromium)

bun run data           # Rebuild public/data from the pinned source
bun run data:check     # Validate the committed data offline

bun run check          # Biome lint and format
bun run typecheck      # TypeScript
bun run test           # Unit tests (Vitest)
bun run test:e2e       # End-to-end tests (Playwright, phone and desktop), against a fresh build
```

Before the first `test:e2e` or `og`, install Playwright's browser once with `bunx playwright install chromium`.

## Project layout

```text
├── scripts/
│   ├── build-data.ts        # `bun run data` and `bun run data:check`
│   ├── gita-data.ts         # Pure conversion and validation (unit-tested)
│   ├── build-sw.ts          # Service worker, run after `vite build`
│   ├── serve.ts             # Local static server for the build
│   ├── check-budgets.ts     # First-load size budgets
│   ├── og-images.ts         # Link-preview cards
│   ├── translation-sources.ts  # Pinned Wikisource revisions and transcription fixes
│   ├── translations.ts      # Tamil and Gujarati parsers and checks
│   └── verse-scripts.ts     # The Sanskrit in eight scripts
├── e2e/                     # Playwright tests, including axe checks and the pre-rendered HTML
├── public/                  # Data, sitemap, manifest, icons, pictures, preview cards
└── src/
    ├── router.tsx           # The router and its defaults
    ├── routes/              # One file per page; __root.tsx holds the document, head and before-paint script
    ├── components/          # ui/, reader/, home/, offline/, search/, saved/ and the pages
    ├── lib/
    │   ├── gitaData.ts      # Data types and cached loaders (read from disk while pre-rendering)
    │   ├── head.ts          # Title, description, canonical and preview tags for a page
    │   ├── useHydrated.ts   # False while a pre-rendered page hydrates, true afterwards
    │   ├── useServiceWorker.ts  # Registers the worker and offers updates
    │   └── …                # Search, offline, progress, today's verse, theme, site URL
    ├── store/               # Preferences, reading history, offline library, notices
    └── styles.css           # Tokens and the reader's layout rules
```

## Deployment

`bun run build` writes everything to `dist/client`. On Vercel, `vercel.json` sets the install and build commands, the output folder, clean URLs, the rewrite of other paths to the shell, and the cache headers. Hosting elsewhere, checking a deployment and changing the domain are covered in [DEPLOYMENT.md](DEPLOYMENT.md).

## Roadmap

The phases, their acceptance criteria and their status are in [REDESIGN_ACTION_PLAN.md](REDESIGN_ACTION_PLAN.md) §9.

- [x] Phase 0: hygiene and guardrails
- [x] Phase 1: static data, verse URLs, bug fixes
- [x] Phase 2: design system and the mobile reader
- [x] Phase 3: chapter list, chapter page, home, About
- [x] Phase 4: offline reading, downloads, install and updates (recorded recitation waits on the audio rights, D-2)
- [x] Phase 5: search, saved verses with notes, progress, sharing
- [x] Phase 6: pre-rendered pages, link previews, size budgets (no analytics, as About promises)
- [x] Phase 7: Tamil and Gujarati translations, the verse in eight scripts, search in them (other languages wait for a free source)

## Licence and credits

The source code is under the **MIT License** (see [LICENSE](LICENSE)). It does not cover the Gita content:

- **Text data:** [gita/gita](https://github.com/gita/gita), maintained by the BhagavadGita.io team (commit `c6fce39`).
- **Sanskrit verses** are public domain. **Translations and commentaries** remain the copyright of their authors and are used under the publisher's terms ([bhagavadgita.com/copyright](https://bhagavadgita.com/copyright)): non-commercial use only, with attribution and the content kept intact. The app must therefore stay free of ads and paid features.
- **Translators:** Swami Sivananda, Swami Adidevananda, Swami Gambirananda, Dr. S. Sankaranarayan, Shri Purohit Swami (English); Swami Ramsukhdas, Swami Tejomayananda (Hindi).
- **Commentators:** Swami Sivananda (English); Swami Chinmayananda, Swami Ramsukhdas (Hindi); Sri Abhinavgupta, Sri Anandgiri, Sri Dhanpati, Sri Jayatritha, Sri Madhavacharya, Sri Madhusudan Saraswati, Sri Neelkanth, Sri Purushottamji, Sri Ramanujacharya, Sri Shankaracharya, Sri Sridhara Swami, Sri Vallabhacharya, Sri Vedantadeshikacharya Venkatanatha (Sanskrit).
- **Pictures:** six manuscript and relief photographs from Wikimedia Commons by Ms Sarah Welch and Michael Gunther, CC BY-SA 4.0, resized only; each is listed with its source on the About page.
- **Tamil:** Subramania Bharati's translation (public domain), from Tamil Wikisource.
- **Gujarati:** Mahatma Gandhi's *Anasaktiyoga* (1930, public domain), from Gujarati Wikisource.
- **Fonts**, under the SIL Open Font License 1.1:
  - Tiro Devanagari Sanskrit, Tiro Tamil, Tiro Bangla, Tiro Kannada and Tiro Telugu (Tiro Typeworks);
  - Noto Serif Gujarati, Malayalam and Oriya (Google);
  - Source Serif 4 (Adobe) and Libre Franklin (Impallari Type).
