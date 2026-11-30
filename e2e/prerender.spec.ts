import { readFileSync } from "node:fs";
import { SITE_URL } from "../src/lib/site";
import { expect, test } from "./fixtures";

const sitemapPaths = [
	...readFileSync("public/sitemap.xml", "utf8").matchAll(
		/<loc>([^<]+)<\/loc>/g,
	),
].map(([, url]) => url.replace(SITE_URL, "") || "/");

function headOf(html: string) {
	const tag = (pattern: RegExp) => html.match(pattern)?.[1];
	return {
		title: tag(/<title>([^<]*)<\/title>/),
		canonical: tag(/<link rel="canonical" href="([^"]+)"/),
		ogTitle: tag(/<meta property="og:title" content="([^"]+)"/),
		ogImage: tag(/<meta property="og:image" content="([^"]+)"/),
	};
}

test.describe("pre-rendered pages", () => {
	test.skip(({ isMobile }) => isMobile, "HTML is the same for every device");

	test("every address in the sitemap is served as HTML with its own title and canonical link", async ({
		request,
	}) => {
		expect(sitemapPaths).toHaveLength(722);
		const titles = new Set<string>();
		for (const path of sitemapPaths) {
			const response = await request.get(path);
			expect(response.status(), path).toBe(200);
			const head = headOf(await response.text());
			expect(head.canonical, path).toBe(
				`${SITE_URL}${path === "/" ? "/" : path}`,
			);
			expect(head.title, path).toBeTruthy();
			titles.add(head.title ?? "");
		}
		expect(titles.size).toBe(722);
	});

	test("a verse page holds the verse, its translation and the preview tags without JavaScript", async ({
		request,
	}) => {
		const html = await (await request.get("/chapter/2/verse/47")).text();
		const head = headOf(html);
		expect(head.title).toBe(
			"Bhagavad Gita 2.47 · Sankhya Yoga · Shrimad Bhagavad Gita",
		);
		expect(head.ogTitle).toBe(head.title);
		expect(head.ogImage).toBe(`${SITE_URL}/og/chapter-2.png`);
		const card = await request.get("/og/chapter-2.png");
		expect(card.headers()["content-type"]).toBe("image/png");
		const body = html.split("<body>")[1];
		expect(body).toContain("कर्मण्येवाधिकारस्ते मा फलेषु कदाचन");
		expect(body).toContain("karmaṇy-evādhikāras te");
		expect(body).toContain("Your right is only to work");
	});

	test("every chapter and the site have a link-preview card", async ({
		request,
	}) => {
		for (const name of [
			"default",
			...Array.from({ length: 18 }, (_, index) => `chapter-${index + 1}`),
		]) {
			const card = await request.get(`/og/${name}.png`);
			expect(card.status(), name).toBe(200);
			expect(card.headers()["content-type"], name).toBe("image/png");
		}
	});

	test("pages hydrate without errors, whether pre-rendered or answered by the shell", async ({
		page,
	}) => {
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.message));
		for (const path of [
			"/",
			"/chapters",
			"/about",
			"/chapter/2",
			"/chapter/11/verse/32",
			"/search?q=duty",
			"/saved",
		]) {
			await page.goto(path);
			expect(errors, path).toEqual([]);
		}
	});

	test("an address that is not a page gets the shell, which shows not found", async ({
		page,
		request,
	}) => {
		const shell = await request.get("/no-such-page");
		expect(shell.status()).toBe(200);
		expect(headOf(await shell.text()).canonical).toBeUndefined();
		await page.goto("/no-such-page");
		await expect(
			page.getByRole("heading", { level: 1, name: "Page not found" }),
		).toBeVisible();
		await expect(page).toHaveTitle(/^Page not found/);
	});
});
