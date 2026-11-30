import { briefOf, loadChapters, loadCredits } from "@/lib/gitaData";
import { pageHead } from "@/lib/head";
import { SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { PageLoading, RouteError } from "../components/RouteStatus";
import { HomePage } from "../components/home/HomePage";

export const Route = createFileRoute("/")({
	loader: async () => {
		const [{ chapters }, credits] = await Promise.all([
			loadChapters(),
			loadCredits(),
		]);
		return { chapters: chapters.map(briefOf), credits };
	},
	head: () =>
		pageHead({ title: SITE_TITLE, description: SITE_DESCRIPTION, path: "/" }),
	pendingComponent: () => <PageLoading label="Loading…" />,
	errorComponent: RouteError,
	component: HomePage,
});
