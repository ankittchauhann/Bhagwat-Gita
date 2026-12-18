import {
	KEPT_EVENT,
	LANGUAGE_SIZES_PATH,
	SCRIPT_SIZES_PATH,
	cacheNameFor,
	chapterPath,
	commentaryPath,
	dataUrl,
	languagePath,
	scriptPath,
	searchPath,
} from "./dataPaths";
import type { TranslationLanguage } from "./languages";
import type { VerseScript } from "./verseScripts";

export { DATA_VERSION } from "./dataPaths";

export type Language = "english" | "hindi" | "sanskrit";

export const SPEAKERS = [
	"krishna",
	"arjuna",
	"sanjaya",
	"dhritarashtra",
] as const;
export type Speaker = (typeof SPEAKERS)[number];

export interface Author {
	id: number;
	name: string;
	language: Language;
}

export interface ChapterInfo {
	number: number;
	name: string;
	nameTransliterated: string;
	nameTranslation: string;
	nameMeaning: string;
	summary: string;
	summaryHindi: string;
	versesCount: number;
}

// Kept small: it is embedded in every pre-rendered page.
export type ChapterBrief = Omit<ChapterInfo, "summary" | "summaryHindi">;

export function briefOf({
	summary: _summary,
	summaryHindi: _summaryHindi,
	...brief
}: ChapterInfo): ChapterBrief {
	return brief;
}

export interface ChaptersIndex {
	source: { repository: string; commit: string };
	chapters: ChapterInfo[];
}

export interface Credits {
	source: { repository: string; commit: string };
	counts: {
		chapters: number;
		verses: number;
		translators: number;
		commentators: number;
		commentaries: number;
	};
	speakers: Record<Speaker, number>;
	translators: Author[];
	commentators: Author[];
}

export interface Verse {
	number: number;
	speaker: Speaker;
	// The "… uvāca" line that opens a speech, present only on its first verse.
	speakerLine: { sanskrit: string; transliteration: string } | null;
	lines: string[];
	transliteration: string[];
	wordMeanings: string;
	translations: Record<string, string>;
	commentators: number[];
}

export interface ChapterFile {
	chapter: ChapterInfo;
	translators: Author[];
	commentators: Author[];
	verses: Verse[];
}

export type VerseCommentary = Record<string, string>;

export interface LanguageVerse {
	text: string;
	// Set when the translator rendered several verses as one passage.
	group?: [number, number];
}

export interface LanguageChapterFile {
	language: TranslationLanguage;
	chapter: number;
	translator: { name: string; nativeName: string };
	summary: string | null;
	verses: (LanguageVerse | null)[];
}

export type LanguageSizes = Record<TranslationLanguage, number[]>;

export interface ScriptChapterFile {
	script: VerseScript;
	chapter: number;
	verses: { lines: string[]; speaker: string | null }[];
}

export type ScriptSizes = Record<VerseScript, number[]>;

// One file per script, so a reader typing in English never downloads the Devanagari one.
export type SearchScript = "latin" | "devanagari" | "tamil" | "gujarati";

export interface SearchFile {
	authors: { id: number; name: string }[];
	// c, v: reference; s: speaker; l: first Sanskrit line, for display; t: searched verse text; x: translations in `authors` order.
	verses: {
		c: number;
		v: number;
		s: Speaker;
		l: string;
		t: string;
		x: string[];
	}[];
}

// Bytes each part takes once saved on the device.
export interface DownloadSizes {
	chapters: { number: number; text: number; commentary: number }[];
}

export class DataLoadError extends Error {
	readonly status: number | null;

	constructor(path: string, status: number | null) {
		super(
			status === null
				? `Couldn't load ${path}. Check your connection and try again.`
				: `Couldn't load ${path} (HTTP ${status}).`,
		);
		this.name = "DataLoadError";
		this.status = status;
	}
}

const cache = new Map<string, Promise<unknown>>();
const loaded = new Map<string, unknown>();

// Storage can stall on a busy device; reading never waits on it longer than this.
export const STORAGE_WAIT = 300;

export function atMost(promise: Promise<unknown>, milliseconds: number) {
	return Promise.race([
		promise.catch(() => {}),
		new Promise<void>((resolve) => setTimeout(resolve, milliseconds)),
	]);
}

// Every chapter and commentary that loads is kept for offline reading, even before the service worker takes over.
async function keep(path: string, response: Response) {
	const cacheName = cacheNameFor(path);
	if (!cacheName || typeof caches === "undefined") {
		return;
	}
	try {
		const store = await caches.open(cacheName);
		if (!(await store.match(dataUrl(path)))) {
			await store.put(dataUrl(path), response);
			window.dispatchEvent(new CustomEvent(KEPT_EVENT, { detail: path }));
		}
	} catch {
		// Storage can be full or blocked; reading still works online.
	}
}

// No server while pre-rendering, so read the files from disk.
async function request(path: string) {
	if (import.meta.env.SSR) {
		const { readFile } = await import("node:fs/promises");
		return new Response(
			await readFile(`${process.cwd()}/public${dataUrl(path)}`, "utf8"),
		);
	}
	return fetch(dataUrl(path));
}

function loadJson<T>(path: string): Promise<T> {
	const cached = cache.get(path);
	if (cached) {
		return cached as Promise<T>;
	}

	const loading = request(path)
		.catch(() => {
			throw new DataLoadError(path, null);
		})
		.then(async (response) => {
			if (!response.ok) {
				throw new DataLoadError(path, response.status);
			}
			const [data] = await Promise.all([
				response.clone().json() as Promise<T>,
				atMost(keep(path, response), STORAGE_WAIT),
			]);
			loaded.set(path, data);
			return data;
		})
		.catch((error: unknown) => {
			cache.delete(path);
			throw error;
		});

	cache.set(path, loading);
	return loading;
}

export function loadChapters() {
	return loadJson<ChaptersIndex>("/chapters.json");
}

export function loadCredits() {
	return loadJson<Credits>("/credits.json");
}

export function loadDownloadSizes() {
	return loadJson<DownloadSizes>("/sizes.json");
}

export function loadSearchFile(script: SearchScript) {
	return loadJson<SearchFile>(searchPath(script));
}

export function loadChapter(chapterNumber: number) {
	return loadJson<ChapterFile>(chapterPath(chapterNumber));
}

export function loadCommentary(chapterNumber: number, verseNumber: number) {
	return loadJson<VerseCommentary>(commentaryPath(chapterNumber, verseNumber));
}

export function loadLanguageChapter(
	language: TranslationLanguage,
	chapterNumber: number,
) {
	return loadJson<LanguageChapterFile>(languagePath(language, chapterNumber));
}

export function loadLanguageSizes() {
	return loadJson<LanguageSizes>(LANGUAGE_SIZES_PATH);
}

export function loadScriptChapter(script: VerseScript, chapterNumber: number) {
	return loadJson<ScriptChapterFile>(scriptPath(script, chapterNumber));
}

export function loadScriptSizes() {
	return loadJson<ScriptSizes>(SCRIPT_SIZES_PATH);
}

// A file already loaded, without waiting a render for its promise.
export function peekLanguageChapter(
	language: TranslationLanguage,
	chapterNumber: number,
) {
	return loaded.get(languagePath(language, chapterNumber)) as
		| LanguageChapterFile
		| undefined;
}

export function peekScriptChapter(script: VerseScript, chapterNumber: number) {
	return loaded.get(scriptPath(script, chapterNumber)) as
		| ScriptChapterFile
		| undefined;
}

export function clearDataCache() {
	cache.clear();
	loaded.clear();
}

export const CHAPTER_COUNT = 18;

const POSITIVE_INTEGER = /^[1-9]\d*$/;

export function parseChapterNumber(value: string): number | null {
	if (!POSITIVE_INTEGER.test(value)) {
		return null;
	}
	const chapterNumber = Number(value);
	return chapterNumber >= 1 && chapterNumber <= CHAPTER_COUNT
		? chapterNumber
		: null;
}

export function parseVerseNumber(
	value: string,
	versesCount: number,
): number | null {
	if (!POSITIVE_INTEGER.test(value)) {
		return null;
	}
	const verseNumber = Number(value);
	return verseNumber >= 1 && verseNumber <= versesCount ? verseNumber : null;
}
