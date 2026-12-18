import type {
	ChapterFile,
	ChapterInfo,
	LanguageChapterFile,
	LanguageSizes,
	LanguageVerse,
	SearchFile,
} from "../src/lib/gitaData";
import {
	LANGUAGES,
	TRANSLATION_LANGUAGES,
	type TranslationLanguage,
} from "../src/lib/languages";
import { jsonFile } from "./gita-data";
import { type GujaratiFix, UNTRANSLATED_VERSES } from "./translation-sources";
import { scriptChapterFile } from "./verse-scripts";

export interface ParsedChapter {
	summary: string;
	// Keyed by the first verse of each passage, in the source's own numbering.
	passages: Map<number, LanguageVerse>;
	leftOut: string[];
	errors: string[];
}

const GUJARATI_DIGITS = "૦૧૨૩૪૫૬૭૮૯";
const SCRIPT_RANGES: Record<TranslationLanguage, RegExp> = {
	ta: /[஀-௿]/u,
	gu: /[઀-૿]/u,
};
const MARKUP = /\{\{|\}\}|<\/?[a-z]|\[\[|\]\]|''|⟦|⟧/i;

function paragraphsOf(text: string) {
	return text
		.split(/\n\s*\n/)
		.map((paragraph) => paragraph.replace(/\s*\n\s*/g, " ").trim())
		.filter(Boolean);
}

function plain(text: string) {
	return text.replace(/'{2,}/g, "").replace(/\s+/g, " ").trim();
}

export function gujaratiNumber(text: string) {
	return Number(
		[...text.trim()]
			.map((digit) => {
				const index = GUJARATI_DIGITS.indexOf(digit);
				return index >= 0 ? String(index) : digit;
			})
			.join(""),
	);
}

const TAMIL_VERSE = /^(\d{1,2})\.\s+/;
const TAMIL_CLOSING = /நிறைவு\s*பெற்றது\.?$/;

export function parseBharatiChapter(wikitext: string): ParsedChapter {
	const body = wikitext
		.replace(/\{\{header[\s\S]*?\n\}\}/, "")
		.replace(/<center>[\s\S]*?<\/center>/g, "");
	const summary: string[] = [];
	const passages = new Map<number, LanguageVerse>();
	const leftOut: string[] = [];
	let last: number | null = null;

	for (const paragraph of paragraphsOf(body)) {
		// Bharati marks a glossed word and its gloss with asterisks.
		const text = plain(paragraph.replace(/\*/g, ""));
		const match = TAMIL_VERSE.exec(text);
		if (match) {
			last = Number(match[1]);
			passages.set(last, { text: text.slice(match[0].length) });
		} else if (last === null) {
			summary.push(text);
		} else if (TAMIL_CLOSING.test(text)) {
			leftOut.push(text);
		} else {
			const previous = passages.get(last);
			if (previous) {
				previous.text = `${previous.text} ${text}`;
			}
		}
	}
	return { summary: summary.join("\n\n"), passages, leftOut, errors: [] };
}

const NUMBER_TOKEN = /[૦-૯0-9]+/g;
const NUMBER_RUN = String.raw`(?:[૦-૯0-9]+\s*[-–]\s*)*[૦-૯0-9]+`;
const FLOAT_RIGHT = /\{\{\s*float right\s*\|([^\n]*?)(?:\}\}|(?=\n)|$)/gi;
const LINE_END_NUMBER = new RegExp(
	String.raw`(^|[\s.।)!?])\(?(${NUMBER_RUN})\)?\s*\.?\s*$`,
);
const MARKER = /⟦(\d+)-(\d+)⟧/g;
// A lone number is a verse when it ends in a full stop, else a reading section.
const LONE_VERSE_NUMBER = new RegExp(
	String.raw`^\s*\(?(${NUMBER_RUN})\)?\s*\.\s*$`,
);
const SECTION_NUMBER = /^\s*[૦-૯0-9]+\s*$/;
const ENDS_WITH_MARKER = /⟦\d+-\d+⟧$/;
const NOTE = /^(?:''')?\s*નોંધ/;
const BOLD_LINE = /^'''[\s\S]*'''\s*\.?$/;
const DEVANAGARI = /[ऀ-ॿ]/u;

function marker(numbers: string) {
	const values = [...numbers.matchAll(NUMBER_TOKEN)].map(([token]) =>
		gujaratiNumber(token),
	);
	return values.length > 0 ? `⟦${values[0]}-${values.at(-1)}⟧` : "";
}

function canEndWithVerseNumber(line: string) {
	const trimmed = line.trim();
	return (
		/\p{L}/u.test(trimmed) &&
		!trimmed.includes("⟦") &&
		!NOTE.test(trimmed) &&
		!BOLD_LINE.test(trimmed) &&
		!/center/i.test(trimmed)
	);
}

// Hand-typed numbers: templates, plain or bracketed, or runs like 26-27-28.
export function scanPageBody(page: string) {
	return page
		.replace(/<noinclude>[\s\S]*?<\/noinclude>/g, "")
		.replace(/<!--[\s\S]*?-->/g, "")
		.replace(/<ref>[\s\S]*?<\/ref>/g, "")
		.replace(/<\/?(?:big|small|nowiki)>/g, "")
		.replace(/\{\{reflist\}\}/gi, "")
		.replace(FLOAT_RIGHT, (_, inner: string) =>
			marker(inner.replace(/\{\{\s*float right\s*\|/gi, "")),
		)
		.split("\n")
		.filter((line) => !SECTION_NUMBER.test(line))
		.map((line) =>
			line.replace(LONE_VERSE_NUMBER, (_, numbers: string) => marker(numbers)),
		)
		.map((line) =>
			canEndWithVerseNumber(line)
				? line.replace(
						LINE_END_NUMBER,
						(_, before: string, numbers: string) =>
							`${before}${marker(numbers)}`,
					)
				: line,
		)
		.join("\n")
		.trim();
}

export function joinScanPages(bodies: string[]) {
	return bodies.reduce((text, body) => {
		if (!text) {
			return body;
		}
		// A paragraph runs on across pages unless the page ends a verse or with {{nop}}.
		return /\{\{nop\}\}$/.test(text) || ENDS_WITH_MARKER.test(text)
			? `${text}\n\n${body}`
			: `${text}\n${body}`;
	}, "");
}

export function parseAnasaktiyogaChapter(
	pages: string[],
	fixes: GujaratiFix[] = [],
): ParsedChapter {
	const text = joinScanPages(pages.map(scanPageBody))
		.replace(/\{\{nop\}\}/gi, "")
		.replace(/\}\}/g, "");
	const summary: string[] = [];
	const passages = new Map<number, LanguageVerse>();
	const openings = new Map<number, string>();
	const leftOut: string[] = [];
	const errors: string[] = [];
	let inSummary = true;

	const place = (verse: string, first: number, last: number) => {
		const fix = fixes.find((entry) => verse.startsWith(entry.startsWith));
		if (fix?.opening) {
			openings.set(fix.verse, verse);
			return;
		}
		const from = fix ? fix.verse : first;
		const to = fix ? fix.verse : last;
		const existing = passages.get(from);
		// The transcription sometimes repeats a verse at the top of the next page.
		if (existing?.text.includes(verse)) {
			return;
		}
		if (existing) {
			errors.push(`verse ${from} numbered twice: "${verse.slice(0, 30)}…"`);
			return;
		}
		passages.set(
			from,
			to > from ? { text: verse, group: [from, to] } : { text: verse },
		);
	};

	const placeNumbered = (line: string) => {
		let start = 0;
		for (const match of line.matchAll(MARKER)) {
			place(
				plain(line.slice(start, match.index)),
				Number(match[1]),
				Number(match[2]),
			);
			start = (match.index ?? 0) + match[0].length;
		}
		const rest = plain(line.slice(start));
		if (rest) {
			leftOut.push(rest);
		}
	};

	for (const block of text.split(/\n\s*\n/)) {
		const lines = block
			.split("\n")
			.map((line) => line.trim())
			.filter(Boolean);
		const paragraph = lines.join(" ");
		if (!paragraph || paragraph.includes("{{center")) {
			continue;
		}
		const isSection = /^<center>/.test(paragraph);
		const isSpeaker = DEVANAGARI.test(paragraph) && !paragraph.includes("⟦");
		if (inSummary && (isSection || isSpeaker || paragraph.includes("⟦"))) {
			inSummary = false;
		}
		if (inSummary) {
			summary.push(plain(paragraph));
			continue;
		}
		if (NOTE.test(paragraph)) {
			// A note can run into the next verse with only a line break between them, or none.
			const [noteLine, ...rest] = lines;
			if (noteLine.includes("⟦")) {
				const fix = fixes.find((entry) => noteLine.includes(entry.startsWith));
				const misplaced = [...noteLine.matchAll(MARKER)].every(([, first]) =>
					passages.has(Number(first)),
				);
				if (fix) {
					placeNumbered(noteLine.slice(noteLine.indexOf(fix.startsWith)));
				} else if (!misplaced) {
					errors.push(
						`a verse number inside a note: "${plain(noteLine).slice(0, 40)}…"`,
					);
				}
			}
			const verseLines = rest.filter((line) => line.includes("⟦"));
			for (const line of verseLines) {
				placeNumbered(line);
			}
			leftOut.push(
				plain(lines.filter((line) => !verseLines.includes(line)).join(" ")),
			);
			continue;
		}
		if (paragraph.includes("⟦")) {
			placeNumbered(paragraph);
			continue;
		}
		const unnumbered = plain(paragraph);
		if (fixes.some((entry) => unnumbered.startsWith(entry.startsWith))) {
			place(unnumbered, 0, 0);
		} else {
			leftOut.push(unnumbered);
		}
	}

	for (const [verse, opening] of openings) {
		const passage = passages.get(verse);
		if (passage) {
			passage.text = `${opening} ${passage.text}`;
		} else {
			errors.push(`verse ${verse}: an opening without its passage`);
		}
	}
	return {
		summary: summary.filter(Boolean).join("\n\n"),
		passages,
		leftOut,
		errors,
	};
}

export function languageChapterFile(
	language: TranslationLanguage,
	chapter: ChapterInfo,
	parsed: ParsedChapter,
	offset = 0,
): { file: LanguageChapterFile; errors: string[] } {
	const label = (verse: number) => `${language} ${chapter.number}.${verse}`;
	const errors = parsed.errors.map(
		(error) => `${language} ${chapter.number}: ${error}`,
	);
	const verses: (LanguageVerse | null)[] = Array.from(
		{ length: chapter.versesCount },
		() => null,
	);

	const sorted = [...parsed.passages].sort(([a], [b]) => a - b);
	for (const [first, passage] of sorted) {
		let from = first + offset;
		const to = (passage.group?.[1] ?? first) + offset;
		let text = passage.text;
		const shared = verses[from - 1];
		// A translator may split a verse between two passages, as Gandhi does with 1.28.
		if (shared?.group && shared.group[1] === from && to > from) {
			from = shared.group[0];
			text = `${shared.text} ${text}`;
			for (let verse = from; verse <= shared.group[1]; verse += 1) {
				verses[verse - 1] = null;
			}
		}
		const entry: LanguageVerse =
			to > from ? { text, group: [from, to] } : { text };
		for (let verse = from; verse <= to; verse += 1) {
			if (verse < 1 || verse > chapter.versesCount) {
				errors.push(`${label(verse)}: no such verse`);
			} else if (verses[verse - 1]) {
				errors.push(`${label(verse)}: translated twice`);
			} else {
				verses[verse - 1] = entry;
			}
		}
	}

	return {
		file: {
			language,
			chapter: chapter.number,
			translator: {
				name: LANGUAGES[language].translator.name,
				nativeName: LANGUAGES[language].translator.nativeName,
			},
			summary: parsed.summary || null,
			verses,
		},
		errors,
	};
}

export function validateLanguageFile(
	file: LanguageChapterFile,
	chapter: ChapterInfo,
): string[] {
	const errors: string[] = [];
	const { language } = file;
	const untranslated = new Set(UNTRANSLATED_VERSES[language]);
	if (!TRANSLATION_LANGUAGES.includes(language)) {
		return [`unknown language "${language}"`];
	}
	const { translator } = LANGUAGES[language];
	if (
		file.translator.name !== translator.name ||
		file.translator.nativeName !== translator.nativeName
	) {
		errors.push(
			`${language} ${chapter.number}: translator differs from src/lib/languages.ts`,
		);
	}
	if (file.chapter !== chapter.number) {
		errors.push(
			`${language} ${chapter.number}: file is for chapter ${file.chapter}`,
		);
	}
	if (file.verses.length !== chapter.versesCount) {
		errors.push(
			`${language} ${chapter.number}: ${file.verses.length} verses, expected ${chapter.versesCount}`,
		);
	}
	const texts = [
		...(file.summary ? [file.summary] : []),
		...file.verses.flatMap((verse) => (verse ? [verse.text] : [])),
	];
	file.verses.forEach((verse, index) => {
		const reference = `${chapter.number}.${index + 1}`;
		const label = `${language} ${reference}`;
		if (!verse) {
			if (!untranslated.has(reference)) {
				errors.push(`${label}: no translation`);
			}
			return;
		}
		if (untranslated.has(reference)) {
			errors.push(`${label}: expected no translation`);
		}
		if (!verse.text.trim()) {
			errors.push(`${label}: empty translation`);
		}
		if (verse.group) {
			const [from, to] = verse.group;
			if (!(from <= index + 1 && index + 1 <= to && from < to)) {
				errors.push(`${label}: outside its group ${from}–${to}`);
			}
		}
	});
	for (const text of texts) {
		if (MARKUP.test(text)) {
			errors.push(
				`${language} ${chapter.number}: markup left in "${text.slice(0, 40)}…"`,
			);
		}
		const letters = [...text].filter((character) => /\p{L}/u.test(character));
		const inScript = letters.filter((character) =>
			SCRIPT_RANGES[language].test(character),
		);
		if (letters.length > 0 && inScript.length / letters.length < 0.9) {
			errors.push(
				`${language} ${chapter.number}: not in ${LANGUAGES[language].name} script "${text.slice(0, 40)}…"`,
			);
		}
	}
	return errors;
}

export interface TranslationSources {
	tamil: Map<number, string>;
	gujaratiPages: Map<number, string>;
}

export function buildLanguageFiles(
	chapters: ChapterInfo[],
	sources: TranslationSources,
	pages: {
		gujarati: { chapter: number; from: number; to: number }[];
		gujaratiFixes: Partial<Record<number, GujaratiFix[]>>;
		gujaratiOffsets: Partial<Record<number, number>>;
	},
): { files: LanguageChapterFile[]; errors: string[] } {
	const files: LanguageChapterFile[] = [];
	const errors: string[] = [];
	for (const chapter of chapters) {
		const tamil = sources.tamil.get(chapter.number);
		if (tamil === undefined) {
			errors.push(`ta ${chapter.number}: source page missing`);
		} else {
			const built = languageChapterFile(
				"ta",
				chapter,
				parseBharatiChapter(tamil),
			);
			files.push(built.file);
			errors.push(
				...built.errors,
				...validateLanguageFile(built.file, chapter),
			);
		}

		const range = pages.gujarati.find(
			(entry) => entry.chapter === chapter.number,
		);
		const scans: string[] = [];
		for (let page = range?.from ?? 1; range && page <= range.to; page += 1) {
			const scan = sources.gujaratiPages.get(page);
			if (scan === undefined) {
				errors.push(`gu ${chapter.number}: scan page ${page} missing`);
			} else {
				scans.push(scan);
			}
		}
		if (!range) {
			errors.push(`gu ${chapter.number}: no scan pages listed`);
			continue;
		}
		const built = languageChapterFile(
			"gu",
			chapter,
			parseAnasaktiyogaChapter(
				scans,
				pages.gujaratiFixes[chapter.number] ?? [],
			),
			pages.gujaratiOffsets[chapter.number] ?? 0,
		);
		files.push(built.file);
		errors.push(...built.errors, ...validateLanguageFile(built.file, chapter));
	}
	return { files, errors };
}

const encoder = new TextEncoder();

export function languageSizesFor(files: LanguageChapterFile[]): LanguageSizes {
	return Object.fromEntries(
		TRANSLATION_LANGUAGES.map((language) => [
			language,
			files
				.filter((file) => file.language === language)
				.sort((a, b) => a.chapter - b.chapter)
				.map((file) => encoder.encode(jsonFile(file)).byteLength),
		]),
	) as LanguageSizes;
}

// One search file per language, holding its translation and the Sanskrit in its script.
export function languageSearchFiles(
	chapterFiles: ChapterFile[],
	languageFiles: LanguageChapterFile[],
): Record<"tamil" | "gujarati", SearchFile> {
	return Object.fromEntries(
		TRANSLATION_LANGUAGES.map((language) => {
			const { script, translator } = LANGUAGES[language];
			return [
				script,
				{
					authors: [{ id: 0, name: translator.name }],
					verses: chapterFiles.flatMap((file) => {
						const scripted = scriptChapterFile(file, script);
						const translated = languageFiles.find(
							(entry) =>
								entry.language === language &&
								entry.chapter === file.chapter.number,
						);
						return file.verses.map((verse, index) => ({
							c: file.chapter.number,
							v: verse.number,
							s: verse.speaker,
							l: scripted.verses[index].lines[0],
							t: scripted.verses[index].lines.join(" "),
							x: [translated?.verses[index]?.text ?? ""],
						}));
					}),
				},
			];
		}),
	) as Record<"tamil" | "gujarati", SearchFile>;
}
