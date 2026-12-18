// Usage: `bun run data` rebuilds public/data from the pinned source; `bun run data:check` validates the committed files offline.
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
	type ChapterFile,
	type ChapterInfo,
	type ChaptersIndex,
	DATA_VERSION,
	type LanguageChapterFile,
	type VerseCommentary,
} from "../src/lib/gitaData";
import { TRANSLATION_LANGUAGES } from "../src/lib/languages";
import { SITE_URL } from "../src/lib/site";
import {
	type BuiltData,
	SOURCE_COMMIT,
	type SourceAuthoredText,
	type SourceChapter,
	type SourceVerse,
	buildData,
	commentaryKey,
	creditsFor,
	downloadSizesFor,
	jsonFile as json,
	searchFilesFor,
	sitemapXml,
	validateBuiltData,
} from "./gita-data";
import {
	GUJARATI_CHAPTER_PAGES,
	GUJARATI_FIXES,
	GUJARATI_PAGE_REVISIONS,
	GUJARATI_VERSE_OFFSET,
	TAMIL_CHAPTER_PAGES,
	WIKISOURCE_API,
} from "./translation-sources";
import {
	buildLanguageFiles,
	languageSearchFiles,
	languageSizesFor,
	validateLanguageFile,
} from "./translations";
import {
	scriptFilesFor,
	scriptSizesFor,
	validateScriptFile,
} from "./verse-scripts";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(PUBLIC_DIR, "data", DATA_VERSION);
const SITEMAP_FILE = path.join(PUBLIC_DIR, "sitemap.xml");

async function download<T>(file: string): Promise<T> {
	const url = `https://raw.githubusercontent.com/gita/gita/${SOURCE_COMMIT}/data/${file}`;
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(`${url}: HTTP ${response.status}`);
	}
	return (await response.json()) as T;
}

async function wikisourceRevisions(wiki: "ta" | "gu", revisions: number[]) {
	const texts = new Map<number, string>();
	for (let start = 0; start < revisions.length; start += 50) {
		const url = new URL(WIKISOURCE_API(wiki));
		url.search = new URLSearchParams({
			action: "query",
			prop: "revisions",
			revids: revisions.slice(start, start + 50).join("|"),
			rvprop: "ids|content",
			rvslots: "main",
			format: "json",
			formatversion: "2",
		}).toString();
		const response = await fetch(url, {
			headers: { "User-Agent": "gita-reader-data-build/1.0" },
		});
		if (!response.ok) {
			throw new Error(`${wiki}.wikisource.org: HTTP ${response.status}`);
		}
		const body = (await response.json()) as {
			query?: {
				pages: {
					revisions?: { revid: number; slots: { main: { content: string } } }[];
				}[];
			};
		};
		for (const page of body.query?.pages ?? []) {
			for (const revision of page.revisions ?? []) {
				texts.set(revision.revid, revision.slots.main.content);
			}
		}
	}
	const missing = revisions.filter((revision) => !texts.has(revision));
	if (missing.length > 0) {
		throw new Error(
			`${wiki}.wikisource.org: revisions not found: ${missing.join(", ")}`,
		);
	}
	return texts;
}

async function downloadTranslations(chapters: ChapterInfo[]) {
	console.log("Downloading pinned Wikisource revisions (Tamil, Gujarati)…");
	const tamil = await wikisourceRevisions(
		"ta",
		TAMIL_CHAPTER_PAGES.map((page) => page.revision),
	);
	const gujarati = await wikisourceRevisions(
		"gu",
		Object.values(GUJARATI_PAGE_REVISIONS),
	);
	return buildLanguageFiles(
		chapters,
		{
			tamil: new Map(
				TAMIL_CHAPTER_PAGES.map((page) => [
					page.chapter,
					tamil.get(page.revision) ?? "",
				]),
			),
			gujaratiPages: new Map(
				Object.entries(GUJARATI_PAGE_REVISIONS).map(([page, revision]) => [
					Number(page),
					gujarati.get(revision) ?? "",
				]),
			),
		},
		{
			gujarati: GUJARATI_CHAPTER_PAGES,
			gujaratiFixes: GUJARATI_FIXES,
			gujaratiOffsets: GUJARATI_VERSE_OFFSET,
		},
	);
}

async function readJson<T>(file: string): Promise<T> {
	return JSON.parse(await readFile(file, "utf8")) as T;
}

async function build() {
	console.log(`Downloading gita/gita@${SOURCE_COMMIT.slice(0, 7)}…`);
	const [chapters, verses, translations, commentaries] = await Promise.all([
		download<SourceChapter[]>("chapters.json"),
		download<SourceVerse[]>("verse.json"),
		download<SourceAuthoredText[]>("translation.json"),
		download<SourceAuthoredText[]>("commentary.json"),
	]);

	const { data, errors } = buildData({
		chapters,
		verses,
		translations,
		commentaries,
	});
	const languages = await downloadTranslations(data.index.chapters);
	const scriptFiles = scriptFilesFor(data.chapterFiles);
	const scriptErrors = scriptFiles.flatMap((file) =>
		validateScriptFile(file, data.chapterFiles[file.chapter - 1]),
	);
	if (errors.length + languages.errors.length + scriptErrors.length > 0) {
		fail([...errors, ...languages.errors, ...scriptErrors]);
		return;
	}

	await rm(DATA_DIR, { recursive: true, force: true });
	await mkdir(path.join(DATA_DIR, "chapter"), { recursive: true });
	await writeFile(path.join(DATA_DIR, "chapters.json"), json(data.index));
	for (const file of data.chapterFiles) {
		await writeFile(
			path.join(DATA_DIR, "chapter", `${file.chapter.number}.json`),
			json(file),
		);
		const commentaryDir = path.join(
			DATA_DIR,
			"commentary",
			String(file.chapter.number),
		);
		await mkdir(commentaryDir, { recursive: true });
		for (const verse of file.verses) {
			await writeFile(
				path.join(commentaryDir, `${verse.number}.json`),
				json(
					data.commentary.get(commentaryKey(file.chapter.number, verse.number)),
				),
			);
		}
	}
	await writeFile(path.join(DATA_DIR, "credits.json"), json(creditsFor(data)));
	await writeFile(
		path.join(DATA_DIR, "sizes.json"),
		json(downloadSizesFor(data)),
	);
	await mkdir(path.join(DATA_DIR, "search"), { recursive: true });
	for (const [script, file] of Object.entries(searchFilesFor(data))) {
		await writeFile(
			path.join(DATA_DIR, "search", `${script}.json`),
			json(file),
		);
	}
	await writeFile(SITEMAP_FILE, sitemapXml(SITE_URL, data.chapterFiles));
	for (const file of languages.files) {
		const dir = path.join(DATA_DIR, "lang", file.language);
		await mkdir(dir, { recursive: true });
		await writeFile(path.join(dir, `${file.chapter}.json`), json(file));
	}
	await writeFile(
		path.join(DATA_DIR, "lang", "sizes.json"),
		json(languageSizesFor(languages.files)),
	);
	for (const [script, file] of Object.entries(
		languageSearchFiles(data.chapterFiles, languages.files),
	)) {
		await writeFile(
			path.join(DATA_DIR, "search", `${script}.json`),
			json(file),
		);
	}
	for (const file of scriptFiles) {
		const dir = path.join(DATA_DIR, "script", file.script);
		await mkdir(dir, { recursive: true });
		await writeFile(path.join(dir, `${file.chapter}.json`), json(file));
	}
	await writeFile(
		path.join(DATA_DIR, "script", "sizes.json"),
		json(scriptSizesFor(scriptFiles)),
	);

	report(data, languages.files);
}

async function check() {
	const index = await readJson<ChaptersIndex>(
		path.join(DATA_DIR, "chapters.json"),
	);
	const chapterFiles: ChapterFile[] = [];
	const commentary = new Map<string, VerseCommentary>();
	const errors: string[] = [];

	const chapterNames = await readdir(path.join(DATA_DIR, "chapter"));
	if (chapterNames.length !== index.chapters.length) {
		errors.push(
			`expected ${index.chapters.length} files in chapter/, found ${chapterNames.length}`,
		);
	}

	for (const chapter of index.chapters) {
		const file = await readJson<ChapterFile>(
			path.join(DATA_DIR, "chapter", `${chapter.number}.json`),
		);
		chapterFiles.push(file);

		const commentaryDir = path.join(
			DATA_DIR,
			"commentary",
			String(chapter.number),
		);
		const verseFiles = await readdir(commentaryDir);
		if (verseFiles.length !== file.verses.length) {
			errors.push(
				`commentary/${chapter.number}: ${verseFiles.length} files for ${file.verses.length} verses`,
			);
		}
		for (const verse of file.verses) {
			commentary.set(
				commentaryKey(chapter.number, verse.number),
				await readJson<VerseCommentary>(
					path.join(commentaryDir, `${verse.number}.json`),
				),
			);
		}
	}

	const data: BuiltData = { index, chapterFiles, commentary };
	errors.push(...validateBuiltData(data));

	const credits = await readFile(path.join(DATA_DIR, "credits.json"), "utf8");
	if (credits !== json(creditsFor(data))) {
		errors.push(
			`public/data/${DATA_VERSION}/credits.json is out of date; run \`bun run data\``,
		);
	}

	const sizes = await readFile(path.join(DATA_DIR, "sizes.json"), "utf8");
	if (sizes !== json(downloadSizesFor(data))) {
		errors.push(
			`public/data/${DATA_VERSION}/sizes.json is out of date; run \`bun run data\``,
		);
	}

	for (const [script, file] of Object.entries(searchFilesFor(data))) {
		const committed = await readFile(
			path.join(DATA_DIR, "search", `${script}.json`),
			"utf8",
		).catch(() => null);
		if (committed !== json(file)) {
			errors.push(
				`public/data/${DATA_VERSION}/search/${script}.json is out of date; run \`bun run data\``,
			);
		}
	}

	const languageFiles: LanguageChapterFile[] = [];
	for (const language of TRANSLATION_LANGUAGES) {
		for (const chapter of index.chapters) {
			const file = await readJson<LanguageChapterFile>(
				path.join(DATA_DIR, "lang", language, `${chapter.number}.json`),
			).catch(() => null);
			if (!file) {
				errors.push(`lang/${language}/${chapter.number}.json is missing`);
				continue;
			}
			languageFiles.push(file);
			errors.push(...validateLanguageFile(file, chapter));
		}
	}
	for (const [script, file] of Object.entries(
		languageSearchFiles(chapterFiles, languageFiles),
	)) {
		const committed = await readFile(
			path.join(DATA_DIR, "search", `${script}.json`),
			"utf8",
		).catch(() => null);
		if (committed !== json(file)) {
			errors.push(
				`public/data/${DATA_VERSION}/search/${script}.json is out of date; run \`bun run data\``,
			);
		}
	}
	const languageSizes = await readFile(
		path.join(DATA_DIR, "lang", "sizes.json"),
		"utf8",
	).catch(() => null);
	if (languageSizes !== json(languageSizesFor(languageFiles))) {
		errors.push(
			`public/data/${DATA_VERSION}/lang/sizes.json is out of date; run \`bun run data\``,
		);
	}

	const scriptFiles = scriptFilesFor(chapterFiles);
	for (const file of scriptFiles) {
		const source = chapterFiles.find(
			(chapterFile) => chapterFile.chapter.number === file.chapter,
		);
		if (source) {
			errors.push(...validateScriptFile(file, source));
		}
		const committed = await readFile(
			path.join(DATA_DIR, "script", file.script, `${file.chapter}.json`),
			"utf8",
		).catch(() => null);
		if (committed !== json(file)) {
			errors.push(
				`script/${file.script}/${file.chapter}.json is out of date; run \`bun run data\``,
			);
		}
	}
	const scriptSizes = await readFile(
		path.join(DATA_DIR, "script", "sizes.json"),
		"utf8",
	).catch(() => null);
	if (scriptSizes !== json(scriptSizesFor(scriptFiles))) {
		errors.push(
			`public/data/${DATA_VERSION}/script/sizes.json is out of date; run \`bun run data\``,
		);
	}

	const sitemap = await readFile(SITEMAP_FILE, "utf8");
	if (sitemap !== sitemapXml(SITE_URL, chapterFiles)) {
		errors.push("public/sitemap.xml is out of date; run `bun run data`");
	}

	if (errors.length > 0) {
		fail(errors);
		return;
	}
	report(data, languageFiles);
}

function report(data: BuiltData, languageFiles: LanguageChapterFile[]) {
	const verses = data.chapterFiles.reduce(
		(sum, file) => sum + file.verses.length,
		0,
	);
	const commentaries = [...data.commentary.values()].reduce(
		(sum, entry) => sum + Object.keys(entry).length,
		0,
	);
	const translated = TRANSLATION_LANGUAGES.map(
		(language) =>
			`${language} ${languageFiles
				.filter((file) => file.language === language)
				.reduce((sum, file) => sum + file.verses.filter(Boolean).length, 0)}`,
	).join(", ");
	console.log(
		`OK: ${data.index.chapters.length} chapters, ${verses} verses, ${data.chapterFiles[0].translators.length} translators, ${data.chapterFiles[0].commentators.length} commentators, ${commentaries} commentaries; verses translated: ${translated}.`,
	);
}

function fail(errors: string[]) {
	console.error(`Data validation failed (${errors.length}):`);
	for (const error of errors.slice(0, 50)) {
		console.error(`  - ${error}`);
	}
	process.exitCode = 1;
}

await (process.argv.includes("--check") ? check() : build());
