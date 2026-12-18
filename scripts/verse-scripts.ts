import Sanscript from "@indic-transliteration/sanscript";
import type {
	ChapterFile,
	ScriptChapterFile,
	ScriptSizes,
} from "../src/lib/gitaData";
import { VERSE_SCRIPTS, type VerseScript } from "../src/lib/verseScripts";
import { jsonFile } from "./gita-data";

const SCHEMES: Record<VerseScript, string> = {
	bengali: "bengali",
	assamese: "assamese",
	gujarati: "gujarati",
	kannada: "kannada",
	malayalam: "malayalam",
	odia: "oriya",
	tamil: "tamil_superscripted",
	telugu: "telugu",
};

const BLOCKS: Record<VerseScript, RegExp> = {
	bengali: /[ঀ-৿]/u,
	assamese: /[ঀ-৿]/u,
	gujarati: /[઀-૿]/u,
	kannada: /[ಀ-೿]/u,
	malayalam: /[ഀ-ൿ]/u,
	odia: /[଀-୿]/u,
	tamil: /[஀-௿]/u,
	telugu: /[ఀ-౿]/u,
};

const MALAYALAM_CONSONANT = "[ക-ഹ]";

// Each script's own printing conventions where the converter's output differs.
const AFTER: Partial<Record<VerseScript, (text: string) => string>> = {
	malayalam: (text) =>
		text
			.replace(new RegExp(`ര്(?=${MALAYALAM_CONSONANT})`, "g"), "ർ")
			.replace(/ന്(?=\s|$)/g, "ൻ")
			.replace(/ല്(?=\s|$)/g, "ൽ")
			.replace(/ള്(?=\s|$)/g, "ൾ")
			.replace(/ണ്(?=\s|$)/g, "ൺ"),
	odia: (text) => text.replace(/ଯ/g, "ୟ").replace(/୍ଵ/g, "୍ୱ").replace(/ଵ/g, "ବ"),
	tamil: (text) => text.replace(/[ʼˮ]/g, ""),
};

export function toScript(devanagari: string, script: VerseScript) {
	// The source types the long vowel ॄ as ृ with a nukta, and has one stray nukta.
	const clean = devanagari.replace(/ृ़/g, "ॄ").replace(/़/g, "");
	const converted = clean
		.split(/([।॥])/)
		.map((part) =>
			part === "।" || part === "॥"
				? part
				: Sanscript.t(part, "devanagari", SCHEMES[script]),
		)
		.join("");
	return AFTER[script]?.(converted) ?? converted;
}

export function scriptChapterFile(
	file: ChapterFile,
	script: VerseScript,
): ScriptChapterFile {
	return {
		script,
		chapter: file.chapter.number,
		verses: file.verses.map((verse) => ({
			lines: verse.lines.map((line) => toScript(line, script)),
			speaker: verse.speakerLine
				? toScript(verse.speakerLine.sanskrit, script)
				: null,
		})),
	};
}

export function validateScriptFile(
	file: ScriptChapterFile,
	source: ChapterFile,
): string[] {
	const errors: string[] = [];
	const label = `${file.script} ${source.chapter.number}`;
	if (!VERSE_SCRIPTS.includes(file.script)) {
		return [`unknown script "${file.script}"`];
	}
	if (file.verses.length !== source.verses.length) {
		errors.push(
			`${label}: ${file.verses.length} verses, expected ${source.verses.length}`,
		);
	}
	file.verses.forEach((verse, index) => {
		const original = source.verses[index];
		if (!original) {
			return;
		}
		if (verse.lines.length !== original.lines.length) {
			errors.push(
				`${label}.${index + 1}: line count differs from the Sanskrit`,
			);
		}
		if (Boolean(verse.speaker) !== Boolean(original.speakerLine)) {
			errors.push(
				`${label}.${index + 1}: speaker line differs from the Sanskrit`,
			);
		}
		for (const line of [
			...verse.lines,
			...(verse.speaker ? [verse.speaker] : []),
		]) {
			const left = [...line].filter(
				(character) => /[ऀ-ॿ]/u.test(character) && !"।॥ऽ".includes(character),
			);
			if (left.length > 0) {
				errors.push(`${label}.${index + 1}: Devanagari left in "${line}"`);
			}
			const letters = [...line].filter((character) =>
				/\p{L}|\p{M}/u.test(character),
			);
			if (letters.some((character) => !BLOCKS[file.script].test(character))) {
				errors.push(
					`${label}.${index + 1}: characters outside the script in "${line}"`,
				);
			}
		}
	});
	return errors;
}

const encoder = new TextEncoder();

export function scriptFilesFor(chapterFiles: ChapterFile[]) {
	return VERSE_SCRIPTS.flatMap((script) =>
		chapterFiles.map((file) => scriptChapterFile(file, script)),
	);
}

export function scriptSizesFor(files: ScriptChapterFile[]): ScriptSizes {
	return Object.fromEntries(
		VERSE_SCRIPTS.map((script) => [
			script,
			files
				.filter((file) => file.script === script)
				.sort((a, b) => a.chapter - b.chapter)
				.map((file) => encoder.encode(jsonFile(file)).byteLength),
		]),
	) as ScriptSizes;
}
