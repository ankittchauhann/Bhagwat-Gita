import { ChapterDownload } from "@/components/offline/ChapterDownload";
import { RadioList, SegmentedControl, Switch } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import type { Author, ChapterInfo } from "@/lib/gitaData";
import { LANGUAGES } from "@/lib/languages";
import {
	READER_LANGUAGES,
	READER_LANGUAGE_INFO,
	type ReaderLanguageInfo,
} from "@/lib/readerLanguages";
import {
	type ThemeSetting,
	applyThemeSetting,
	readThemeSetting,
} from "@/lib/theme";
import { SCRIPTS } from "@/lib/verseScripts";
import { type TextSize, usePreferences } from "@/store/preferencesStore";
import { useEffect, useState } from "react";

const THEME_OPTIONS: { value: ThemeSetting; label: string }[] = [
	{ value: "system", label: "System" },
	{ value: "light", label: "Light" },
	{ value: "dark", label: "Dark" },
];

const SIZE_OPTIONS: { value: TextSize; label: string }[] = [
	{ value: 0, label: "Small" },
	{ value: 1, label: "Default" },
	{ value: 2, label: "Large" },
	{ value: 3, label: "Largest" },
];

export const TRANSLATION_SECTION_ID = "settings-translation";
export const LANGUAGE_SECTION_ID = "settings-language";

function languageDetail(info: ReaderLanguageInfo) {
	if (info.translation === "hindi") {
		return "Hindi translation; the verse stays in Devanagari";
	}
	if (info.translation && info.script) {
		return `Translation by ${LANGUAGES[info.translation].translator.name}; the verse in ${SCRIPTS[info.script].name} script`;
	}
	if (info.script) {
		return `The verse in ${SCRIPTS[info.script].name} script; no translation yet`;
	}
	return "No second translation";
}

function LanguageLabel({ info }: { info: ReaderLanguageInfo }) {
	return (
		<span className="py-2">
			{info.code === "en" ? (
				info.name
			) : (
				<>
					<span lang={info.code}>{info.nativeName}</span> · {info.name}
				</>
			)}
			<span className="block text-[13px] leading-snug text-muted">
				{languageDetail(info)}
			</span>
		</span>
	);
}

export function SettingsSheet({
	open,
	onClose,
	chapter,
	translators,
	focusSection,
}: {
	open: boolean;
	onClose: () => void;
	chapter: ChapterInfo;
	translators: Author[];
	focusSection: string | null;
}) {
	const preferences = usePreferences();
	const language = READER_LANGUAGE_INFO[preferences.language];
	const [theme, setTheme] = useState<ThemeSetting>(readThemeSetting);

	useEffect(() => {
		if (open && focusSection) {
			document.getElementById(focusSection)?.scrollIntoView({ block: "start" });
		}
	}, [open, focusSection]);

	const authorOptions = (language: Author["language"]) =>
		translators
			.filter((author) => author.language === language)
			.map((author) => ({ value: author.id, label: author.name }));

	return (
		<Sheet open={open} onClose={onClose} title="Reading settings">
			<div className="space-y-7">
				<SegmentedControl
					legend="Theme"
					options={THEME_OPTIONS}
					value={theme}
					onChange={(value) => {
						setTheme(value);
						applyThemeSetting(value);
					}}
				/>
				<SegmentedControl
					legend="Sanskrit text size"
					options={SIZE_OPTIONS}
					value={preferences.sanskritSize}
					onChange={(sanskritSize) =>
						preferences.setPreferences({ sanskritSize })
					}
				/>
				<SegmentedControl
					legend="Translation text size"
					options={SIZE_OPTIONS}
					value={preferences.translationSize}
					onChange={(translationSize) =>
						preferences.setPreferences({ translationSize })
					}
				/>
				<fieldset>
					<legend className="mb-1 text-[14px] font-semibold">Show</legend>
					<div className="divide-y">
						<Switch
							label="Transliteration"
							checked={preferences.showTransliteration}
							onChange={(showTransliteration) =>
								preferences.setPreferences({ showTransliteration })
							}
						/>
						<Switch
							label="Word meanings"
							checked={preferences.showWordMeanings}
							onChange={(showWordMeanings) =>
								preferences.setPreferences({ showWordMeanings })
							}
						/>
					</div>
				</fieldset>
				<div id={LANGUAGE_SECTION_ID} className="scroll-mt-4 space-y-4">
					<RadioList
						legend="Your language"
						options={READER_LANGUAGES.map((code) => ({
							value: code,
							label: <LanguageLabel info={READER_LANGUAGE_INFO[code]} />,
						}))}
						value={preferences.language}
						onChange={(language) => preferences.setPreferences({ language })}
					/>
					{language.script && (
						<Switch
							label={`Verse in ${SCRIPTS[language.script].name} script`}
							checked={preferences.verseInScript}
							onChange={(verseInScript) =>
								preferences.setPreferences({ verseInScript })
							}
						/>
					)}
					{language.translation === "hindi" && (
						<RadioList
							legend="Hindi translation"
							options={authorOptions("hindi")}
							value={preferences.hindiTranslatorId}
							onChange={(hindiTranslatorId) =>
								preferences.setPreferences({ hindiTranslatorId })
							}
						/>
					)}
				</div>
				<div id={TRANSLATION_SECTION_ID} className="scroll-mt-4">
					<RadioList
						legend="English translation"
						options={authorOptions("english")}
						value={preferences.englishTranslatorId}
						onChange={(englishTranslatorId) =>
							preferences.setPreferences({ englishTranslatorId })
						}
					/>
				</div>
				<ChapterDownload chapter={chapter} inSheet />
			</div>
		</Sheet>
	);
}
