import {
	SPEAKERS,
	STORAGE_WAIT,
	atMost,
	briefOf,
	loadChapter,
	loadChapters,
	parseChapterNumber,
} from "@/lib/gitaData";
import { NOT_FOUND_HEAD, chapterShareImage, pageHead } from "@/lib/head";
import { SITE_TITLE } from "@/lib/site";
import { startOfflineLibrary } from "@/store/offlineStore";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { ChapterOverview } from "../components/ChapterOverview";
import {
	NotFoundPage,
	PageLoading,
	RouteError,
} from "../components/RouteStatus";

interface ChapterSearch {
	verse?: number;
}

export const Route = createFileRoute("/chapter/$chapterId/")({
	validateSearch: (search: Record<string, unknown>): ChapterSearch => {
		const verse = Number(search.verse);
		return Number.isInteger(verse) && verse > 0 ? { verse } : {};
	},
	// Old links such as /chapter/2?verse=47 still open the verse.
	beforeLoad: ({ params, search }) => {
		const chapterNumber = parseChapterNumber(params.chapterId);
		if (chapterNumber === null) {
			throw notFound();
		}
		if (search.verse) {
			throw redirect({
				to: "/chapter/$chapterId/verse/$verseNumber",
				params: {
					chapterId: String(chapterNumber),
					verseNumber: String(search.verse),
				},
				replace: true,
			});
		}
	},
	loader: async ({ params }) => {
		const chapterNumber = parseChapterNumber(params.chapterId);
		if (chapterNumber === null) {
			throw notFound();
		}
		const [chapterFile, { chapters }] = await Promise.all([
			loadChapter(chapterNumber),
			loadChapters(),
			atMost(startOfflineLibrary(), STORAGE_WAIT),
		]);
		const { chapter, verses } = chapterFile;
		const speakers = SPEAKERS.map((speaker) => ({
			speaker,
			count: verses.filter((verse) => verse.speaker === speaker).length,
		})).filter(({ count }) => count > 0);
		return { chapter, speakers, chapters: chapters.map(briefOf) };
	},
	head: ({ loaderData }) => {
		if (!loaderData) {
			return NOT_FOUND_HEAD;
		}
		const { chapter } = loaderData;
		return pageHead({
			title: `Chapter ${chapter.number} · ${chapter.nameTranslation} · ${SITE_TITLE}`,
			description: `Bhagavad Gita chapter ${chapter.number}, ${chapter.nameTranslation} (${chapter.nameMeaning}): ${chapter.versesCount} verses, with a summary in English and Hindi.`,
			path: `/chapter/${chapter.number}`,
			image: chapterShareImage(chapter.number),
		});
	},
	pendingComponent: () => <PageLoading label="Loading chapter…" />,
	errorComponent: RouteError,
	notFoundComponent: NotFoundPage,
	component: ChapterOverview,
});
