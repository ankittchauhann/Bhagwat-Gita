// Mirrors vercel.json so e2e tests see what production serves.
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";
import { createGzip } from "node:zlib";

function option(name: string, fallback: string) {
	const index = process.argv.indexOf(name);
	return index > 0 ? process.argv[index + 1] : fallback;
}

const ROOT = path.resolve(option("--dir", "dist/client"));
const port = Number(option("--port", "4173"));
const FALLBACK = option("--fallback", "_shell.html");

const TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json",
	".webmanifest": "application/manifest+json",
	".xml": "application/xml",
	".txt": "text/plain; charset=utf-8",
	".png": "image/png",
	".jpg": "image/jpeg",
	".svg": "image/svg+xml",
	".woff": "font/woff",
	".woff2": "font/woff2",
};

async function isFile(filePath: string) {
	try {
		return (await stat(filePath)).isFile();
	} catch {
		return false;
	}
}

async function find(pathname: string) {
	const candidates = pathname.endsWith("/")
		? [`${pathname}index.html`]
		: [pathname, `${pathname}.html`, `${pathname}/index.html`];
	for (const candidate of candidates) {
		const filePath = path.join(ROOT, candidate);
		if (filePath.startsWith(ROOT) && (await isFile(filePath))) {
			return filePath;
		}
	}
	return null;
}

const server = createServer(async (request, response) => {
	const { pathname } = new URL(request.url ?? "/", "http://localhost");
	let filePath = await find(decodeURIComponent(pathname));
	if (!filePath) {
		if (/^\/(data|images|assets)\//.test(pathname) || /\.\w+$/.test(pathname)) {
			response.writeHead(404).end("Not found");
			return;
		}
		filePath = path.join(ROOT, FALLBACK);
	}
	const type = TYPES[path.extname(filePath)] ?? "application/octet-stream";
	const compress =
		/text|javascript|json|xml|svg/.test(type) &&
		/\bgzip\b/.test(String(request.headers["accept-encoding"]));
	response.writeHead(200, {
		"content-type": type,
		...(compress
			? { "content-encoding": "gzip", vary: "accept-encoding" }
			: {}),
	});
	const file = createReadStream(filePath);
	(compress ? file.pipe(createGzip()) : file).pipe(response);
});

server.listen(port, () => {
	console.log(`Serving dist/client on http://localhost:${port}`);
});
