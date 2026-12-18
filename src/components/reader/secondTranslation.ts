import type { Author, LanguageChapterFile, Verse } from "@/lib/gitaData";
import { LANGUAGES, type TranslationLanguage } from "@/lib/languages";
import type { ReaderLanguageInfo } from "@/lib/readerLanguages";

export interface SecondTranslation {
	language: string;
	lang: string;
	translator: string;
	text: string | null;
	note: string | null;
}

export function secondTranslationOf({
	language,
	translation,
	translationFile,
	failed,
	chapterNumber,
	verse,
	hindiTranslator,
}: {
	language: ReaderLanguageInfo;
	translation: TranslationLanguage | null;
	translationFile: LanguageChapterFile | undefined;
	failed: boolean;
	chapterNumber: number;
	verse: Verse;
	hindiTranslator: Author | undefined;
}): SecondTranslation | null {
	if (language.translation === "hindi") {
		const text = hindiTranslator ? verse.translations[hindiTranslator.id] : "";
		return hindiTranslator && text
			? {
					language: "Hindi",
					lang: "hi",
					translator: hindiTranslator.name,
					text,
					note: null,
				}
			: null;
	}
	if (!translation) {
		return null;
	}
	const info = LANGUAGES[translation];
	const base = {
		language: info.name,
		lang: info.code,
		translator: info.translator.name,
	};
	if (!translationFile) {
		return {
			...base,
			text: null,
			note: failed
				? `The ${info.name} translation isn't saved on this device.`
				: null,
		};
	}
	const entry = translationFile.verses[verse.number - 1];
	if (!entry) {
		return {
			...base,
			text: null,
			note:
				info.countNote ??
				`${info.translator.name}'s translation has no ${chapterNumber}.${verse.number}.`,
		};
	}
	const [first, last] = entry.group ?? [];
	return {
		...base,
		text: entry.text,
		note:
			first && last
				? `${info.translator.name} translates ${chapterNumber}.${first}–${last} as one passage.`
				: null,
	};
}
