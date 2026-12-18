// Runs after vite build: the shell only exists once pages are pre-rendered.
import { generateSW } from "workbox-build";
import { DATA_VERSION, FONT_CACHE, IMAGE_CACHE } from "../src/lib/dataPaths";

const CLIENT_DIR = "dist/client";

const { count, size, warnings } = await generateSW({
	swDest: `${CLIENT_DIR}/sw.js`,
	globDirectory: CLIENT_DIR,
	globPatterns: [
		"**/*.{js,css}",
		"_shell.html",
		"**/*-{devanagari,latin}-*.woff2",
		`data/${DATA_VERSION}/{chapters,credits,sizes}.json`,
		"Bhagwat-Gita-{32x32,192x192}.png",
		"manifest.webmanifest",
	],
	globIgnores: ["sw.js", "workbox-*.js"],
	navigateFallback: "/_shell.html",
	navigateFallbackDenylist: [/^\/data\//, /^\/images\//, /\.\w+$/],
	cleanupOutdatedCaches: true,
	clientsClaim: true,
	skipWaiting: false,
	mode: "production",
	runtimeCaching: [
		{
			// src/lib/gitaData.ts writes these caches; the worker only reads them.
			urlPattern: new RegExp(
				`/data/${DATA_VERSION}/(chapter|commentary|search|lang|script)/`,
			),
			handler: async ({ request }) =>
				(await caches.match(request)) ?? fetch(request),
		},
		{
			// Script fonts are kept the first time they show, not precached.
			urlPattern: /\/assets\/.+\.woff2$/,
			handler: "CacheFirst",
			options: {
				cacheName: FONT_CACHE,
				expiration: { maxEntries: 20 },
				cacheableResponse: { statuses: [200] },
			},
		},
		{
			urlPattern: /\/images\/.+\.jpg$/,
			handler: "StaleWhileRevalidate",
			options: {
				cacheName: IMAGE_CACHE,
				expiration: { maxEntries: 40 },
				cacheableResponse: { statuses: [200] },
			},
		},
	],
});

for (const warning of warnings) {
	console.warn(warning);
}
console.log(
	`Service worker: ${count} files precached (${Math.round(size / 1024)} KiB).`,
);
