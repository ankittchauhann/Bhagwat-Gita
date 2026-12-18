import type { VerseScript } from "./verseScripts";

export const TRANSLATION_LANGUAGES = ["ta", "gu"] as const;
export type TranslationLanguage = (typeof TRANSLATION_LANGUAGES)[number];

export interface LanguageInfo {
	code: TranslationLanguage;
	name: string;
	nativeName: string;
	script: VerseScript & ("tamil" | "gujarati");
	translator: { name: string; nativeName: string; lived: string };
	work: { title: string; nativeTitle: string; published: string | null };
	rights: string;
	source: { name: string; url: string };
	// Why a verse has no translation, when the translator follows another verse count.
	countNote?: string;
}

export const LANGUAGES: Record<TranslationLanguage, LanguageInfo> = {
	ta: {
		code: "ta",
		name: "Tamil",
		nativeName: "தமிழ்",
		script: "tamil",
		translator: {
			name: "Subramania Bharati",
			nativeName: "சுப்பிரமணிய பாரதியார்",
			lived: "1882–1921",
		},
		work: {
			title: "Bharati's translation of the Bhagavad Gita",
			nativeTitle: "பாரதியாரின் பகவத் கீதை மொழிபெயர்ப்பு",
			published: null,
		},
		rights:
			"Public domain: Bharati died in 1921, and the Government of Tamil Nadu nationalised his works in 1949.",
		source: {
			name: "Tamil Wikisource",
			url: "https://ta.wikisource.org/wiki/பாரதியாரின்_பகவத்_கீதை_மொழிபெயர்ப்பு",
		},
	},
	gu: {
		code: "gu",
		name: "Gujarati",
		nativeName: "ગુજરાતી",
		script: "gujarati",
		translator: {
			name: "Mahatma Gandhi",
			nativeName: "મહાત્મા ગાંધી",
			lived: "1869–1948",
		},
		work: {
			title: "Anasaktiyoga",
			nativeTitle: "અનાસક્તિયોગ",
			published: "1930",
		},
		rights: "Public domain: Gandhi died in 1948.",
		countNote:
			"Gandhi follows the 700-verse count, which leaves out this verse, so his chapter 13 begins at 13.2.",
		source: {
			name: "Gujarati Wikisource",
			url: "https://gu.wikisource.org/wiki/અનાસક્તિયોગ",
		},
	},
};

export function isTranslationLanguage(
	value: unknown,
): value is TranslationLanguage {
	return (TRANSLATION_LANGUAGES as readonly unknown[]).includes(value);
}
