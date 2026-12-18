import { loadCredits } from "@/lib/gitaData";
import { pageHead } from "@/lib/head";
import { SITE_TITLE } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { AboutPage } from "../components/AboutPage";
import { PageLoading, RouteError } from "../components/RouteStatus";

export const Route = createFileRoute("/about")({
	loader: () => loadCredits(),
	head: () =>
		pageHead({
			title: `About and sources · ${SITE_TITLE}`,
			description:
				"Where the Sanskrit text, the translations in English, Hindi, Tamil and Gujarati, the sixteen commentaries and the pictures in this Bhagavad Gita reader come from, and their terms.",
			path: "/about",
		}),
	pendingComponent: () => <PageLoading label="Loading…" />,
	errorComponent: RouteError,
	component: AboutPage,
});
