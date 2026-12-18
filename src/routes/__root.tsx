import { READER_LANGUAGES, READER_LANGUAGE_INFO } from "@/lib/readerLanguages";
import sanskritFontUrl from "@fontsource/tiro-devanagari-sanskrit/files/tiro-devanagari-sanskrit-devanagari-400-normal.woff2?url";
import {
	HeadContent,
	Outlet,
	Scripts,
	createRootRoute,
} from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { type ReactNode, useEffect } from "react";
import { NotFoundPage } from "../components/RouteStatus";
import { AppNotices } from "../components/offline/AppNotices";
import { RetryWhenOnline } from "../components/offline/RetryWhenOnline";
import { SearchShortcut } from "../components/search/SearchShortcut";
import { NOT_FOUND_HEAD } from "../lib/head";
import { captureInstallPrompt } from "../lib/install";
import { SITE_DESCRIPTION, SITE_TITLE } from "../lib/site";
import { THEME_COLORS, followSystemTheme } from "../lib/theme";
import reportWebVitals from "../reportWebVitals";
import { startOfflineLibrary } from "../store/offlineStore";
import appCss from "../styles.css?url";

// Keep in sync with src/lib/theme.ts and src/store/preferencesStore.ts.
const SCRIPT_LANGUAGES = READER_LANGUAGES.filter(
	(code) => READER_LANGUAGE_INFO[code].script,
);

const BEFORE_PAINT = `(function () {
  var root = document.documentElement;
  var stored = null;
  try { stored = localStorage.getItem("theme"); } catch (error) {}
  var dark = stored === "dark" || (stored !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  var color = document.createElement("meta");
  color.name = "theme-color";
  color.content = dark ? "${THEME_COLORS.dark}" : "${THEME_COLORS.light}";
  document.head.appendChild(color);
  try {
    var prefs = JSON.parse(localStorage.getItem("gita_prefs_v1") || "{}").state || {};
    ["sanskritSize", "translationSize"].forEach(function (key) {
      if ([0, 1, 2, 3].indexOf(prefs[key]) >= 0) root.dataset[key] = prefs[key];
    });
    var language = prefs.language || (prefs.showHindi === false ? "en" : "hi");
    root.dataset.language = language;
    if (${JSON.stringify(SCRIPT_LANGUAGES)}.indexOf(language) >= 0 && prefs.verseInScript !== false) root.dataset.verseScript = language;
  } catch (error) {}
})();`;

// Not in an effect: Chrome may offer installing before hydration.
if (typeof window !== "undefined") {
	captureInstallPrompt();
	startOfflineLibrary();
	followSystemTheme();
}

export const Route = createRootRoute({
	head: ({ match }) => ({
		meta: [
			{ charSet: "utf-8" },
			{
				name: "viewport",
				content: "width=device-width, initial-scale=1.0, viewport-fit=cover",
			},
			{ name: "apple-mobile-web-app-title", content: "Gita" },
			{ name: "description", content: SITE_DESCRIPTION },
			// The shell answers unknown addresses.
			...(match.status === "notFound" || match._notFound
				? NOT_FOUND_HEAD.meta
				: [{ title: SITE_TITLE }]),
		],
		links: [
			{ rel: "stylesheet", href: appCss },
			{
				rel: "preload",
				as: "font",
				type: "font/woff2",
				href: sanskritFontUrl,
				crossOrigin: "anonymous",
			},
			{
				rel: "icon",
				type: "image/png",
				sizes: "32x32",
				href: "/Bhagwat-Gita-32x32.png",
			},
			{ rel: "apple-touch-icon", href: "/Bhagwat-Gita-192x192.png" },
			{ rel: "manifest", href: "/manifest.webmanifest" },
		],
		scripts: [{ children: BEFORE_PAINT }],
	}),
	shellComponent: RootDocument,
	component: RootComponent,
	notFoundComponent: NotFoundPage,
});

function RootDocument({ children }: { children: ReactNode }) {
	return (
		// The before-paint script sets the theme class and text sizes.
		<html lang="en" suppressHydrationWarning>
			<head>
				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}

function RootComponent() {
	useEffect(() => {
		// The page works from here on; end-to-end tests wait for this mark before interacting.
		document.documentElement.dataset.hydrated = "true";
		reportWebVitals();
	}, []);

	return (
		<>
			<Outlet />
			<AppNotices />
			<RetryWhenOnline />
			<SearchShortcut />
			<TanStackRouterDevtools />
		</>
	);
}
