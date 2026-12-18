import type { Author, Verse } from "@/lib/gitaData";
import { cn } from "@/lib/utils";
import { ChangeButton } from "./VerseLeaf";
import type { SecondTranslation } from "./secondTranslation";

function Translation({
	language,
	translator,
	lang,
	text,
	note,
	onChange,
	className,
}: {
	language: string;
	translator: string;
	lang: string;
	text: string | null;
	note?: string | null;
	onChange: () => void;
	className?: string;
}) {
	return (
		<section
			className={className}
			data-second-translation={lang === "en" ? undefined : lang}
		>
			<div className="flex items-center justify-between gap-4">
				<h2 className="text-[14px] font-semibold text-muted">
					{language} · <span>{translator}</span>
				</h2>
				<ChangeButton
					label={`Change ${language} translation`}
					onClick={onChange}
				/>
			</div>
			{note && (
				<p className="mt-2 rounded-[6px] bg-surface px-3 py-2 text-[14px] leading-snug">
					{note}
				</p>
			)}
			{text && (
				<p lang={lang} className="reading-text mt-2">
					{text}
				</p>
			)}
		</section>
	);
}

export function TranslationColumns({
	verse,
	englishTranslator,
	second,
	onChangeEnglish,
	onChangeSecond,
}: {
	verse: Verse;
	englishTranslator: Author | undefined;
	second: SecondTranslation | null;
	onChangeEnglish: () => void;
	onChangeSecond: () => void;
}) {
	const english = englishTranslator && verse.translations[englishTranslator.id];
	const showSecond = second && (second.text || second.note);

	return (
		<div
			className={cn(
				"mt-7 grid",
				showSecond ? "grid-cols-2" : "max-w-[46rem] grid-cols-1",
			)}
		>
			{englishTranslator && english && (
				<Translation
					language="English"
					translator={englishTranslator.name}
					lang="en"
					text={english}
					onChange={onChangeEnglish}
					className={showSecond ? "border-r pr-10" : undefined}
				/>
			)}
			{second && showSecond && (
				<Translation
					language={second.language}
					translator={second.translator}
					lang={second.lang}
					text={second.text}
					note={second.note}
					onChange={onChangeSecond}
					className="pl-10"
				/>
			)}
		</div>
	);
}
