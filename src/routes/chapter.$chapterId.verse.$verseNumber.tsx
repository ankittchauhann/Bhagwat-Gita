import {
	briefOf,
	loadChapter,
	loadChapters,
	parseChapterNumber,
	parseVerseNumber,
} from "@/lib/gitaData";
import { NOT_FOUND_HEAD, chapterShareImage, pageHead } from "@/lib/head";
import { SITE_TITLE } from "@/lib/site";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { NotFoundPage, RouteError } from "../components/RouteStatus";
import { ReaderPage } from "../components/reader/ReaderPage";
import { ReaderSkeleton } from "../components/reader/ReaderSkeleton";

export const Route = createFileRoute("/chapter/$chapterId/verse/$verseNumber")({
	loader: async ({ params }) => {
		const chapterNumber = parseChapterNumber(params.chapterId);
		if (chapterNumber === null) {
			throw notFound();
		}

		const [chapterFile, { chapters }] = await Promise.all([
			loadChapter(chapterNumber),
			loadChapters(),
		]);
		const verseNumber = parseVerseNumber(
			params.verseNumber,
			chapterFile.chapter.versesCount,
		);
		if (verseNumber === null) {
			throw notFound();
		}

		const { chapter, translators, commentators, verses } = chapterFile;
		return {
			chapter,
			verse: verses[verseNumber - 1],
			verseNumber,
			translators,
			commentators,
			chapters: chapters.map(briefOf),
		};
	},
	head: ({ loaderData }) => {
		if (!loaderData) {
			return NOT_FOUND_HEAD;
		}
		const { chapter, verseNumber } = loaderData;
		const reference = `${chapter.number}.${verseNumber}`;
		return pageHead({
			title: `Bhagavad Gita ${reference} · ${chapter.nameTranslation} · ${SITE_TITLE}`,
			description: `Bhagavad Gita chapter ${chapter.number}, verse ${verseNumber} (${chapter.nameMeaning}) in Sanskrit, with transliteration, word meanings, translations and commentaries.`,
			path: `/chapter/${chapter.number}/verse/${verseNumber}`,
			image: chapterShareImage(chapter.number),
		});
	},
	pendingComponent: ReaderSkeleton,
	errorComponent: RouteError,
	notFoundComponent: NotFoundPage,
	component: ReaderPage,
});
