import type { Author, ScriptChapterFile, Verse } from "@/lib/gitaData";
import { markerNumber } from "@/lib/readerLanguages";
import { SCRIPTS, type VerseScript } from "@/lib/verseScripts";
import { usePreferences } from "@/store/preferencesStore";
import type { ReactNode } from "react";
import { halfVerses } from "./verseNavigation";

const DEVANAGARI = /[ऀ-ॿ]/;

export function ChangeButton({
	label,
	onClick,
}: {
	label: string;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			aria-label={label}
			className="-mr-3 min-h-11 shrink-0 rounded-[6px] px-3 text-[14px] font-semibold text-ink underline decoration-control underline-offset-4 hover:bg-surface"
		>
			Change
		</button>
	);
}

function layouts(lines: string[]) {
	const paired = halfVerses(lines);
	return paired.length === lines.length
		? [{ lines, className: undefined }]
		: [
				{ lines, className: "narrow-only" },
				{ lines: paired, className: "wide-only" },
			];
}

export function VerseLeaf({
	chapterNumber,
	verse,
	script,
	scriptVerse,
	scriptPending,
	translator,
	onChangeTranslator,
	actions,
}: {
	chapterNumber: number;
	verse: Verse;
	script: VerseScript | null;
	scriptVerse: ScriptChapterFile["verses"][number] | undefined;
	scriptPending: boolean;
	translator: Author | undefined;
	onChangeTranslator: () => void;
	actions?: ReactNode;
}) {
	const showTransliteration = usePreferences(
		(state) => state.showTransliteration,
	);
	const translation = translator ? verse.translations[translator.id] : "";
	const shownScript = script && scriptVerse ? script : null;
	const lines = shownScript && scriptVerse ? scriptVerse.lines : verse.lines;
	const speaker =
		shownScript && scriptVerse
			? scriptVerse.speaker
			: verse.speakerLine?.sanskrit;
	const lang = shownScript ? SCRIPTS[shownScript].lang : "sa";
	// The space stays outside the marker so it can move to its own line after a long word.
	const marker = (
		<>
			{" "}
			<span aria-hidden="true" className="whitespace-nowrap text-rubric">
				{"॥ "}
				{markerNumber(chapterNumber, verse.number, shownScript)}
				{" ॥"}
			</span>
		</>
	);

	return (
		<article className="ruled-leaf mt-4 rounded-[8px] bg-leaf px-7 py-6 md:px-12 md:py-9 lg:px-30 lg:pt-9 lg:pb-10 lg:text-center">
			{speaker && (
				<p
					lang={lang}
					data-script={shownScript ?? "devanagari"}
					className="mb-1 font-sanskrit text-[17px] text-muted"
				>
					{speaker}
				</p>
			)}
			<p
				lang={lang}
				data-script={shownScript ?? "devanagari"}
				data-pending={scriptPending || undefined}
				className={`verse-sanskrit verse-lines wide-centre${lines.length === 4 ? " long-metre" : ""}`}
			>
				{layouts(lines).map(({ lines, className }) =>
					lines.map((line, index) => (
						<span key={`${className}-${line}`} className={className}>
							{line}
							{index === lines.length - 1 && marker}
						</span>
					)),
				)}
			</p>

			{showTransliteration && (
				<p className="transliteration-text verse-lines wide-centre mt-4 text-muted lg:mt-5">
					{verse.speakerLine && (
						<span lang="sa-Latn">{verse.speakerLine.transliteration}</span>
					)}
					{layouts(verse.transliteration).map(({ lines, className }) =>
						lines.map((line) => (
							<span
								key={`${className}-${line}`}
								lang={DEVANAGARI.test(line) ? "sa" : "sa-Latn"}
								className={className}
							>
								{line}
							</span>
						)),
					)}
				</p>
			)}

			{translator && translation && (
				<div className="mt-6 border-t pt-5 lg:hidden">
					<p lang="en" className="reading-text">
						{translation}
					</p>
					<p className="mt-3 flex min-h-11 items-center justify-between gap-4 text-[14px] text-muted">
						<span>{translator.name}</span>
						<ChangeButton
							label="Change English translation"
							onClick={onChangeTranslator}
						/>
					</p>
				</div>
			)}
			{actions && (
				<div className="-mx-4 mt-2 border-t pt-1 md:-mx-8 lg:hidden">
					{actions}
				</div>
			)}
		</article>
	);
}
