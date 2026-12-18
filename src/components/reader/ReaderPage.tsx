import { NoteSheet } from "@/components/saved/NoteSheet";
import {
	Button,
	IconButton,
	buttonClass,
	iconButtonClass,
} from "@/components/ui/button";
import {
	loadChapter,
	loadChapters,
	loadLanguageChapter,
	loadScriptChapter,
} from "@/lib/gitaData";
import { verseKey } from "@/lib/progress";
import { useLanguageFiles } from "@/lib/useLanguageFiles";
import { WIDE_SCREEN, useMediaQuery } from "@/lib/useMediaQuery";
import { cn } from "@/lib/utils";
import { usePreferences } from "@/store/preferencesStore";
import { useReadingHistory } from "@/store/readingHistoryStore";
import {
	Link,
	getRouteApi,
	useNavigate,
	useRouter,
} from "@tanstack/react-router";
import { ALargeSmall, ArrowLeft, ChevronDown, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { ChapterRuler, ProgressStrip, StepLink } from "./ChapterRuler";
import {
	LANGUAGE_SECTION_ID,
	SettingsSheet,
	TRANSLATION_SECTION_ID,
} from "./SettingsSheet";
import { TranslationColumns } from "./TranslationColumns";
import { VerseActions, VerseNote } from "./VerseActions";
import { VerseGridSheet } from "./VerseGridSheet";
import { VerseLeaf } from "./VerseLeaf";
import { VerseStudy, WideStudy } from "./VerseStudy";
import { secondTranslationOf } from "./secondTranslation";
import { useSwipe } from "./useSwipe";
import {
	SPEAKER_NAMES,
	type VerseTarget,
	adjacentVerses,
	reference,
	verseParams,
} from "./verseNavigation";

const route = getRouteApi("/chapter/$chapterId/verse/$verseNumber");

type OpenSheet =
	| { kind: "settings"; section: string | null }
	| { kind: "verses" }
	| { kind: "note" }
	| null;

function isTypingTarget(target: EventTarget | null) {
	if (!(target instanceof HTMLElement)) {
		return false;
	}
	return (
		target.isContentEditable ||
		["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)
	);
}

export function ReaderPage() {
	const navigate = useNavigate();
	const router = useRouter();
	const { chapter, verse, verseNumber, translators, commentators, chapters } =
		route.useLoaderData();
	// Chosen after hydration; rendering both would duplicate the commentary.
	const wideStudy = useMediaQuery(WIDE_SCREEN);
	const current = { chapter: chapter.number, verse: verseNumber };
	const { previous, next } = adjacentVerses(
		chapters,
		chapter.number,
		verseNumber,
	);

	const preferences = usePreferences(
		useShallow((state) => ({
			englishTranslatorId: state.englishTranslatorId,
			hindiTranslatorId: state.hindiTranslatorId,
		})),
	);
	const languageFiles = useLanguageFiles(chapter.number);
	const { setLastPosition, addToHistory, markVerseAsRead } =
		useReadingHistory();
	const [sheet, setSheet] = useState<OpenSheet>(null);
	const [scrolled, setScrolled] = useState(false);
	const mainRef = useRef<HTMLElement>(null);

	const [shown, setShown] = useState({
		key: reference(current),
		direction: null as "next" | "previous" | null,
	});
	if (shown.key !== reference(current)) {
		const [shownChapter, shownVerse] = shown.key.split(".").map(Number);
		const forward =
			chapter.number > shownChapter ||
			(chapter.number === shownChapter && verseNumber > shownVerse);
		setShown({
			key: reference(current),
			direction: forward ? "next" : "previous",
		});
	}

	const englishTranslators = translators.filter(
		(author) => author.language === "english",
	);
	const translator =
		englishTranslators.find(
			(author) => author.id === preferences.englishTranslatorId,
		) ?? englishTranslators[0];
	const hindiTranslators = translators.filter(
		(author) => author.language === "hindi",
	);
	const hindiTranslator =
		hindiTranslators.find(
			(author) => author.id === preferences.hindiTranslatorId,
		) ?? hindiTranslators[0];
	const second = secondTranslationOf({
		language: languageFiles.language,
		translation: languageFiles.translation,
		translationFile: languageFiles.translationFile,
		failed: languageFiles.failed,
		chapterNumber: chapter.number,
		verse,
		hindiTranslator,
	});
	const verseCommentators = commentators.filter((author) =>
		verse.commentators.includes(author.id),
	);
	const bookmark = useReadingHistory((state) =>
		state.bookmarks.find(
			(entry) => entry.id === verseKey(chapter.number, verse.number),
		),
	);
	const editNote = () => setSheet({ kind: "note" });

	// While another chapter loads, the old verse is still on screen; a second step from it would skip a verse.
	const isNavigating = useCallback(
		() => router.state.status === "pending",
		[router],
	);

	const goTo = useCallback(
		(target: VerseTarget | null) => {
			if (target && !isNavigating()) {
				navigate({
					to: "/chapter/$chapterId/verse/$verseNumber",
					params: verseParams(target),
					replace: true,
					resetScroll: false,
				});
			}
		},
		[navigate, isNavigating],
	);

	useEffect(() => {
		const neighbours = adjacentVerses(chapters, chapter.number, verseNumber);
		for (const target of [neighbours.previous, neighbours.next]) {
			if (target && target.chapter !== chapter.number) {
				loadChapter(target.chapter).catch(() => {});
				if (languageFiles.script) {
					loadScriptChapter(languageFiles.script, target.chapter).catch(
						() => {},
					);
				}
				if (languageFiles.translation) {
					loadLanguageChapter(languageFiles.translation, target.chapter).catch(
						() => {},
					);
				}
			}
		}
	}, [
		chapters,
		chapter.number,
		verseNumber,
		languageFiles.script,
		languageFiles.translation,
	]);

	// Pre-rendered verses ship alone; warm the chapter so Next needs no request.
	useEffect(() => {
		Promise.all([loadChapter(chapter.number), loadChapters()]).catch(() => {});
	}, [chapter.number]);

	useSwipe(mainRef, {
		onSwipeLeft: () => goTo(next),
		onSwipeRight: () => goTo(previous),
	});

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (
				event.defaultPrevented ||
				event.altKey ||
				event.ctrlKey ||
				event.metaKey ||
				event.shiftKey ||
				isTypingTarget(event.target) ||
				document.querySelector("dialog[open]")
			) {
				return;
			}
			if (event.key === "ArrowLeft") {
				goTo(previous);
			} else if (event.key === "ArrowRight") {
				goTo(next);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [goTo, previous, next]);

	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 0);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);

	useEffect(() => {
		if (shown.direction && window.scrollY > 0) {
			window.scrollTo({ top: 0 });
		}
	}, [shown]);

	useEffect(() => {
		const position = {
			chapterId: chapter.number,
			verseNumber: verse.number,
			chapterName: chapter.name,
			chapterNameTranslated: chapter.nameTranslation,
			timestamp: Date.now(),
		};
		setLastPosition(position);
		addToHistory({
			...position,
			versePreview: verse.lines.join(" ").substring(0, 100),
		});
		markVerseAsRead(chapter.number, verse.number);
	}, [chapter, verse, setLastPosition, addToHistory, markVerseAsRead]);

	return (
		<div className="min-h-dvh bg-ground">
			<header
				className={cn(
					"sticky top-0 z-20 border-b bg-ground",
					!scrolled && "border-transparent",
				)}
			>
				<div className="relative mx-auto flex h-12 max-w-[720px] items-center gap-1 px-2 md:px-4 lg:h-14 lg:max-w-[1208px] lg:px-4">
					<a
						href="#verse"
						className="sr-only focus:not-sr-only focus:absolute focus:top-1 focus:left-2 focus:z-30 focus:rounded-[6px] focus:bg-ink focus:px-4 focus:py-2.5 focus:font-semibold focus:text-ground"
					>
						Skip to verse
					</a>
					<Link
						to="/chapter/$chapterId"
						params={{ chapterId: String(chapter.number) }}
						aria-label={`Chapter ${chapter.number} overview`}
						className={iconButtonClass()}
					>
						<ArrowLeft aria-hidden="true" />
					</Link>
					<p className="min-w-0 flex-1 truncate text-[15px] font-semibold">
						Chapter {chapter.number}
						<span className="text-muted">
							{" "}
							· {chapter.nameTranslation}
							<span className="max-lg:hidden"> · {chapter.nameMeaning}</span>
						</span>
					</p>
					<Link to="/search" className={buttonClass("quiet", "max-lg:hidden")}>
						<Search aria-hidden="true" />
						Search
					</Link>
					<Link
						to="/search"
						aria-label="Search"
						className={iconButtonClass("lg:hidden")}
					>
						<Search aria-hidden="true" />
					</Link>
					<Button
						className="max-lg:hidden"
						onClick={() => setSheet({ kind: "settings", section: null })}
					>
						<ALargeSmall aria-hidden="true" />
						Reading settings
					</Button>
					<IconButton
						label="Reading settings"
						className="lg:hidden"
						onClick={() => setSheet({ kind: "settings", section: null })}
					>
						<ALargeSmall aria-hidden="true" />
					</IconButton>
				</div>
				<div className="max-lg:hidden">
					<ChapterRuler
						chapterNumber={chapter.number}
						versesCount={chapter.versesCount}
						current={verseNumber}
						previous={previous}
						next={next}
						blocked={isNavigating}
					/>
				</div>
			</header>

			<main
				id="verse"
				ref={mainRef}
				tabIndex={-1}
				data-reader
				className="mx-auto w-full max-w-[720px] px-4 pt-3 pb-[calc(var(--bottom-bar)+2.5rem)] md:px-6 lg:max-w-[1208px] lg:px-6 lg:pt-4 lg:pb-20"
			>
				<div className="flex items-start justify-between gap-4 lg:items-center">
					<div className="min-w-0 lg:flex lg:items-baseline lg:gap-4">
						<h1 className="text-[20px] leading-7 font-bold tabular-nums lg:text-[24px]">
							<span aria-hidden="true">{reference(current)}</span>
							<span className="sr-only">
								Chapter {chapter.number}, verse {verseNumber}
							</span>
						</h1>
						<p className="text-[15px] text-muted">
							{SPEAKER_NAMES[verse.speaker]} said
						</p>
					</div>
					<div className="flex items-center">
						<div className="flex items-center max-lg:hidden">
							<VerseActions
								chapter={chapter}
								verse={verse}
								translator={translator}
								wide
								onEditNote={editNote}
							/>
							<span aria-hidden="true" className="mx-2 h-6 w-px bg-rule" />
						</div>
						<button
							type="button"
							onClick={() => setSheet({ kind: "verses" })}
							aria-label={`${verseNumber} of ${chapter.versesCount}, choose a verse`}
							className="-mr-2 inline-flex min-h-11 items-center gap-1 rounded-[6px] px-2 text-[15px] font-semibold tabular-nums hover:bg-surface"
						>
							{verseNumber} of {chapter.versesCount}
							<ChevronDown aria-hidden="true" className="size-4 text-muted" />
						</button>
					</div>
				</div>
				<div className="lg:hidden">
					<ProgressStrip
						chapterNumber={chapter.number}
						versesCount={chapter.versesCount}
						current={verseNumber}
						onOpen={() => setSheet({ kind: "verses" })}
					/>
				</div>

				<div
					key={shown.key}
					className={
						shown.direction ? `verse-enter-${shown.direction}` : undefined
					}
				>
					<VerseLeaf
						chapterNumber={chapter.number}
						verse={verse}
						script={languageFiles.script}
						scriptVerse={languageFiles.scriptFile?.verses[verse.number - 1]}
						scriptPending={
							Boolean(languageFiles.script) &&
							!languageFiles.scriptFile &&
							!languageFiles.failed
						}
						translator={translator}
						onChangeTranslator={() =>
							setSheet({ kind: "settings", section: TRANSLATION_SECTION_ID })
						}
						actions={
							<VerseActions
								chapter={chapter}
								verse={verse}
								translator={translator}
								wide={false}
								onEditNote={editNote}
							/>
						}
					/>
					<VerseNote chapter={chapter} verse={verse} onEditNote={editNote} />
					<div className="max-lg:hidden">
						<TranslationColumns
							verse={verse}
							englishTranslator={translator}
							second={second}
							onChangeEnglish={() =>
								setSheet({ kind: "settings", section: TRANSLATION_SECTION_ID })
							}
							onChangeSecond={() =>
								setSheet({ kind: "settings", section: LANGUAGE_SECTION_ID })
							}
						/>
					</div>
					{wideStudy ? (
						<WideStudy
							chapterNumber={chapter.number}
							verse={verse}
							commentators={verseCommentators}
						/>
					) : (
						<div className="lg:hidden">
							<VerseStudy
								chapterNumber={chapter.number}
								verse={verse}
								second={second}
								commentators={verseCommentators}
							/>
						</div>
					)}
				</div>
			</main>

			<nav
				data-bottom-bar
				aria-label="Previous and next verse"
				className="fixed inset-x-0 bottom-0 z-20 border-t bg-ground pb-[env(safe-area-inset-bottom)] lg:hidden"
			>
				<div className="mx-auto flex h-14 max-w-[720px] items-stretch justify-between px-2 md:px-4">
					<StepLink
						target={previous}
						direction="previous"
						blocked={isNavigating}
					/>
					<StepLink target={next} direction="next" blocked={isNavigating} />
				</div>
			</nav>

			<p aria-live="polite" className="sr-only">
				{shown.direction
					? `Chapter ${chapter.number}, verse ${verseNumber}`
					: ""}
			</p>

			<SettingsSheet
				open={sheet?.kind === "settings"}
				onClose={() => setSheet(null)}
				chapter={chapter}
				translators={translators}
				focusSection={sheet?.kind === "settings" ? sheet.section : null}
			/>
			<NoteSheet
				bookmark={bookmark}
				open={sheet?.kind === "note"}
				onClose={() => setSheet(null)}
			/>
			<VerseGridSheet
				open={sheet?.kind === "verses"}
				onClose={() => setSheet(null)}
				chapter={chapter}
				currentVerse={verseNumber}
			/>
		</div>
	);
}
