import { readFileSync } from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { DATA_VERSION } from "./src/lib/dataPaths.ts";

function prerenderedPages() {
	const { chapters } = JSON.parse(
		readFileSync(`public/data/${DATA_VERSION}/chapters.json`, "utf8"),
	) as { chapters: { number: number; versesCount: number }[] };
	const paths = [
		"/",
		"/chapters",
		"/about",
		...chapters.flatMap(({ number, versesCount }) => [
			`/chapter/${number}`,
			...Array.from(
				{ length: versesCount },
				(_, index) => `/chapter/${number}/verse/${index + 1}`,
			),
		]),
	];
	return paths.map((pagePath) => ({ path: pagePath }));
}

// https://vitejs.dev/config/
export default defineConfig({
	plugins: [
		tailwindcss(),
		tanstackStart({
			// Masked as /search so the shell gets a neutral head.
			spa: { enabled: true, maskPath: "/search" },
			pages: prerenderedPages(),
			prerender: {
				enabled: true,
				autoStaticPathsDiscovery: false,
				autoSubfolderIndex: false,
				crawlLinks: false,
				failOnError: true,
			},
		}),
		viteReact(),
	],
	resolve: {
		alias: {
			"@": path.resolve(import.meta.dirname, "./src"),
		},
	},
});
