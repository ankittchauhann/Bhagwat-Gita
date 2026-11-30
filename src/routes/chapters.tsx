import { briefOf, loadChapters, loadCredits } from "@/lib/gitaData";
import { pageHead } from "@/lib/head";
import { SITE_TITLE } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { ChaptersPage } from "../components/ChaptersPage";
import { PageLoading, RouteError } from "../components/RouteStatus";

export const Route = createFileRoute("/chapters")({
	loader: async () => {
		const [{ chapters }, credits] = await Promise.all([
			loadChapters(),
			loadCredits(),
		]);
		return { chapters: chapters.map(briefOf), credits };
	},
	head: () =>
		pageHead({
			title: `All 18 Chapters · ${SITE_TITLE}`,
			description:
				"All 18 chapters of the Bhagavad Gita with their Sanskrit names, meanings, verse counts and summaries.",
			path: "/chapters",
		}),
	pendingComponent: () => <PageLoading label="Loading chapters…" />,
	errorComponent: RouteError,
	component: ChaptersPage,
});
