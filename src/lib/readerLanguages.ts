import { LANGUAGES, type TranslationLanguage } from "./languages";
import { type VerseScript, scriptDigits } from "./verseScripts";

export const READER_LANGUAGES = [
	"en",
	"hi",
	"ta",
	"gu",
	"bn",
	"as",
	"kn",
	"ml",
	"or",
	"te",
] as const;
export type ReaderLanguage = (typeof READER_LANGUAGES)[number];

export interface ReaderLanguageInfo {
	code: ReaderLanguage;
	name: string;
	nativeName: string;
	// "hindi" lives in the chapter files; the others in their own language files.
	translation: "hindi" | TranslationLanguage | null;
	script: VerseScript | null;
}

const scriptOnly = (
	code: ReaderLanguage,
	name: string,
	nativeName: string,
	script: VerseScript,
): ReaderLanguageInfo => ({
	code,
	name,
	nativeName,
	translation: null,
	script,
});

export const READER_LANGUAGE_INFO: Record<ReaderLanguage, ReaderLanguageInfo> =
	{
		en: {
			code: "en",
			name: "English only",
			nativeName: "English only",
			translation: null,
			script: null,
		},
		hi: {
			code: "hi",
			name: "Hindi",
			nativeName: "हिन्दी",
			translation: "hindi",
			script: null,
		},
		ta: {
			code: "ta",
			name: LANGUAGES.ta.name,
			nativeName: LANGUAGES.ta.nativeName,
			translation: "ta",
			script: LANGUAGES.ta.script,
		},
		gu: {
			code: "gu",
			name: LANGUAGES.gu.name,
			nativeName: LANGUAGES.gu.nativeName,
			translation: "gu",
			script: LANGUAGES.gu.script,
		},
		bn: scriptOnly("bn", "Bengali", "বাংলা", "bengali"),
		as: scriptOnly("as", "Assamese", "অসমীয়া", "assamese"),
		kn: scriptOnly("kn", "Kannada", "ಕನ್ನಡ", "kannada"),
		ml: scriptOnly("ml", "Malayalam", "മലയാളം", "malayalam"),
		or: scriptOnly("or", "Odia", "ଓଡ଼ିଆ", "odia"),
		te: scriptOnly("te", "Telugu", "తెలుగు", "telugu"),
	};

export function isReaderLanguage(value: unknown): value is ReaderLanguage {
	return (READER_LANGUAGES as readonly unknown[]).includes(value);
}

const DEVANAGARI_ZERO = 0x0966;

// Tamil and Malayalam readers mostly use 0–9; the other scripts print their own digits.
export function markerNumber(
	chapterNumber: number,
	verseNumber: number,
	script: VerseScript | null,
) {
	const reference = `${chapterNumber}.${verseNumber}`;
	if (script === "tamil" || script === "malayalam") {
		return reference;
	}
	if (script) {
		return `${scriptDigits(chapterNumber, script)}.${scriptDigits(verseNumber, script)}`;
	}
	return reference.replace(/\d/g, (digit) =>
		String.fromCodePoint(DEVANAGARI_ZERO + Number(digit)),
	);
}
