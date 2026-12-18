import {
	type LanguageChapterFile,
	type ScriptChapterFile,
	loadLanguageChapter,
	loadScriptChapter,
	peekLanguageChapter,
	peekScriptChapter,
} from "@/lib/gitaData";
import { READER_LANGUAGE_INFO } from "@/lib/readerLanguages";
import { usePreferences } from "@/store/preferencesStore";
import { useEffect, useState } from "react";
import { useShallow } from "zustand/react/shallow";

export interface LanguageFiles {
	key: string;
	script?: ScriptChapterFile;
	translation?: LanguageChapterFile;
	failed: boolean;
}

export function useLanguageFiles(chapterNumber: number) {
	const { language, verseInScript } = usePreferences(
		useShallow((state) => ({
			language: state.language,
			verseInScript: state.verseInScript,
		})),
	);
	const info = READER_LANGUAGE_INFO[language];
	const script = verseInScript ? info.script : null;
	const translation =
		info.translation && info.translation !== "hindi" ? info.translation : null;
	const key = `${chapterNumber}/${script}/${translation}`;

	const peek = (): LanguageFiles => ({
		key,
		script: script ? peekScriptChapter(script, chapterNumber) : undefined,
		translation: translation
			? peekLanguageChapter(translation, chapterNumber)
			: undefined,
		failed: false,
	});
	const [files, setFiles] = useState<LanguageFiles>(peek);

	useEffect(() => {
		let current = true;
		Promise.allSettled([
			script ? loadScriptChapter(script, chapterNumber) : undefined,
			translation ? loadLanguageChapter(translation, chapterNumber) : undefined,
		]).then(([scriptFile, translationFile]) => {
			if (!current) {
				return;
			}
			setFiles({
				key,
				script:
					scriptFile.status === "fulfilled" ? scriptFile.value : undefined,
				translation:
					translationFile.status === "fulfilled"
						? translationFile.value
						: undefined,
				failed:
					scriptFile.status === "rejected" ||
					translationFile.status === "rejected",
			});
		});
		return () => {
			current = false;
		};
	}, [key, script, translation, chapterNumber]);

	const ready = files.key === key ? files : peek();
	return {
		language: info,
		script,
		translation,
		scriptFile: ready.script,
		translationFile: ready.translation,
		failed: ready.failed,
		loading:
			!ready.failed &&
			((Boolean(script) && !ready.script) ||
				(Boolean(translation) && !ready.translation)),
	};
}
