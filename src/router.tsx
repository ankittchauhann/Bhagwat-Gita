import { createRouter } from "@tanstack/react-router";
import { NotFoundPage, PageLoading } from "./components/RouteStatus";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
	return createRouter({
		routeTree,
		defaultPreload: "intent",
		scrollRestoration: true,
		defaultStructuralSharing: true,
		defaultPreloadStaleTime: 0,
		defaultNotFoundComponent: NotFoundPage,
		defaultPendingComponent: () => <PageLoading label="Loading…" />,
	});
}
