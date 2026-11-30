import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import { groupOf, groupRange } from "../src/lib/chapterGroups";
import { type ChaptersIndex, DATA_VERSION } from "../src/lib/gitaData";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT_DIR = path.join(ROOT, "public", "og");
const font = (file: string) =>
	`file://${path.join(ROOT, "node_modules", file)}`;

const STYLE = `
@font-face { font-family: Tiro; src: url(${font("@fontsource/tiro-devanagari-sanskrit/files/tiro-devanagari-sanskrit-devanagari-400-normal.woff2")}); }
@font-face { font-family: Franklin; font-weight: 100 900; src: url(${font("@fontsource-variable/libre-franklin/files/libre-franklin-latin-wght-normal.woff2")}); }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; padding: 40px; background: #eeecea; font-family: Franklin, sans-serif; color: #1f1e1d; }
.leaf { position: relative; height: 100%; border-radius: 16px; background: #fbfaf8; overflow: hidden; display: flex; flex-direction: column; }
.stripes { display: flex; height: 30px; flex: none; }
.stripes span { flex: none; width: 40px; }
.stripes span:nth-child(odd) { background: #b3261e; }
.body { flex: 1; display: flex; flex-direction: column; padding: 44px 64px 48px; }
.kicker { font-size: 26px; font-weight: 600; color: #5f5b57; }
.sanskrit { font-family: Tiro, serif; line-height: 1.25; margin-top: 14px; white-space: nowrap; }
.english { font-size: 54px; font-weight: 700; letter-spacing: -0.02em; margin-top: 4px; }
.meaning { font-size: 30px; color: #5f5b57; margin-top: 8px; line-height: 1.3; }
.foot { margin-top: auto; display: flex; justify-content: space-between; align-items: baseline; font-size: 24px; color: #5f5b57; }
.mark { font-family: Tiro, serif; font-size: 36px; color: #b3261e; }
`;

function card(content: string) {
	return `<!doctype html><html><head><meta charset="utf-8"><style>${STYLE}</style></head><body><div class="leaf"><div class="stripes">${"<span></span>".repeat(30)}</div><div class="body">${content}</div></div></body></html>`;
}

const { chapters } = JSON.parse(
	await readFile(
		path.join(ROOT, "public", "data", DATA_VERSION, "chapters.json"),
		"utf8",
	),
) as ChaptersIndex;

const cards = [
	{
		file: "default.png",
		html: card(`
			<p class="kicker">18 chapters · 701 verses</p>
			<p class="sanskrit" style="font-size: 104px">श्रीमद्भगवद्गीता</p>
			<p class="english">The Bhagavad Gita, verse by verse</p>
			<p class="meaning">Sanskrit, transliteration, seven translations and sixteen commentaries</p>
			<p class="foot"><span>Free, with no ads</span><span class="mark">॥ गीता ॥</span></p>`),
	},
	...chapters.map((chapter) => {
		const group = groupOf(chapter.number);
		return {
			file: `chapter-${chapter.number}.png`,
			html: card(`
				<p class="kicker">Bhagavad Gita · Chapter ${chapter.number} of ${chapters.length}</p>
				<p class="sanskrit" style="font-size: 96px">${chapter.name}</p>
				<p class="english">${chapter.nameTranslation}</p>
				<p class="meaning">${chapter.nameMeaning}</p>
				<p class="foot"><span>${chapter.versesCount} verses · ${group.name}, ${groupRange(group)}</span><span class="mark">श्रीमद्भगवद्गीता</span></p>`),
		};
	}),
];

await mkdir(OUT_DIR, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const { file, html } of cards) {
	await page.setContent(html);
	await page.evaluate(async () => {
		await document.fonts.ready;
		// A long Sanskrit name shrinks until it fits on one line.
		const name = document.querySelector<HTMLElement>(".sanskrit");
		const width =
			document.querySelector<HTMLElement>(".body")?.clientWidth ?? 0;
		while (name && name.scrollWidth > width - 128) {
			name.style.fontSize = `${Number.parseFloat(name.style.fontSize) - 4}px`;
		}
	});
	await page.screenshot({ path: path.join(OUT_DIR, file) });
}
await browser.close();
console.log(`Wrote ${cards.length} cards to public/og/.`);
