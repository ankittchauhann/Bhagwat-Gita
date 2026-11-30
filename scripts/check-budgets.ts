import { readFile } from "node:fs/promises";
import path from "node:path";
import { gzipSync } from "node:zlib";

const CLIENT_DIR = "dist/client";
const KIB = 1024;

// Gzipped; REDESIGN_ACTION_PLAN.md Phase 6 explains the figures.
const BUDGETS = {
	script: 135 * KIB,
	style: 15 * KIB,
	html: 12 * KIB,
};

const PAGES = [
	"index.html",
	"chapters.html",
	"chapter/2.html",
	"chapter/18/verse/66.html",
];

const gzipped = async (file: string) =>
	gzipSync(await readFile(path.join(CLIENT_DIR, file))).byteLength;

const failures: string[] = [];
for (const page of PAGES) {
	const html = await readFile(path.join(CLIENT_DIR, page), "utf8");
	const assets = new Set(
		[...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map(
			([, asset]) => asset,
		),
	);
	const sizes = { script: 0, style: 0, html: await gzipped(page) };
	for (const asset of assets) {
		sizes[asset.endsWith(".css") ? "style" : "script"] += await gzipped(asset);
	}
	const report = (Object.keys(BUDGETS) as (keyof typeof BUDGETS)[]).map(
		(kind) => {
			const over = sizes[kind] > BUDGETS[kind];
			if (over) {
				failures.push(`${page}: ${kind} ${Math.round(sizes[kind] / KIB)} KiB`);
			}
			return `${kind} ${(sizes[kind] / KIB).toFixed(1)}/${BUDGETS[kind] / KIB} KiB${over ? " OVER" : ""}`;
		},
	);
	console.log(`${page.padEnd(26)} ${report.join("  ")}`);
}

if (failures.length > 0) {
	console.error(`Over budget:\n  ${failures.join("\n  ")}`);
	process.exitCode = 1;
}
