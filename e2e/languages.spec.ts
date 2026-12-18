import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

function verseHeading(page: Page, chapter: number, verse: number) {
	return page.getByRole("heading", {
		level: 1,
		name: `Chapter ${chapter}, verse ${verse}`,
	});
}

function secondTranslation(page: Page, language: string) {
	return page
		.locator(`[data-second-translation="${language}"]`)
		.filter({ visible: true });
}

async function chooseLanguage(page: Page, name: RegExp) {
	await page.getByRole("button", { name: "Reading settings" }).click();
	const dialog = page.getByRole("dialog", { name: "Reading settings" });
	await dialog.getByRole("radio", { name }).check();
	return dialog;
}

async function readIn(page: Page, preferences: Record<string, unknown>) {
	await page.addInitScript((state) => {
		localStorage.setItem(
			"gita_prefs_v1",
			JSON.stringify({ state, version: 1 }),
		);
	}, preferences);
}

test("a Tamil reader gets Bharati's translation and the verse in Tamil script, kept after reload", async ({
	page,
}) => {
	await page.goto("/chapter/2/verse/47");
	const dialog = await chooseLanguage(page, /^தமிழ் · Tamil/);
	await expect(
		dialog.getByRole("switch", { name: "Verse in Tamil script" }),
	).toBeChecked();
	await expect(
		dialog.getByRole("radiogroup", { name: "Hindi translation" }),
	).toHaveCount(0);
	await dialog.getByRole("button", { name: "Close" }).click();

	const verse = page.locator("p.verse-sanskrit");
	await expect(verse).toHaveAttribute("lang", "sa-Taml");
	await expect(verse).toContainText("கர்மண்யேவாதி⁴காரஸ்தே");
	await expect(verse).toContainText("॥ 2.47 ॥");
	await expect(secondTranslation(page, "ta")).toContainText(
		"Subramania Bharati",
	);
	await expect(secondTranslation(page, "hi")).toHaveCount(0);

	await page.reload();
	await expect(verse).toHaveAttribute("lang", "sa-Taml");
	await expect(secondTranslation(page, "ta")).toBeVisible();

	const settings = await chooseLanguage(page, /^தமிழ் · Tamil/);
	await settings
		.getByRole("switch", { name: "Verse in Tamil script" })
		.uncheck();
	await settings.getByRole("button", { name: "Close" }).click();
	await expect(verse).toHaveAttribute("lang", "sa");
	await expect(verse).toContainText("कर्मण्येवाधिकारस्ते");
	await expect(secondTranslation(page, "ta")).toBeVisible();
});

test("Gujarati shows Gandhi's passage for verses he translates together, and says why 13.1 has none", async ({
	page,
	isMobile,
}) => {
	await readIn(page, { language: "gu", translationOpen: true });
	await page.goto("/chapter/1/verse/27");
	await expect(page.locator("p.verse-sanskrit")).toContainText("॥ ૧.૨૭ ॥");
	const gujarati = secondTranslation(page, "gu");
	await expect(gujarati).toContainText(
		"Mahatma Gandhi translates 1.26–29 as one passage.",
	);
	await expect(gujarati.locator("p[lang=gu]")).toContainText("સસરાઓ અને સ્નેહીઓ");

	await page.goto("/chapter/13/verse/1");
	await expect(verseHeading(page, 13, 1)).toBeVisible();
	await expect(secondTranslation(page, "gu")).toContainText(
		"Gandhi follows the 700-verse count",
	);
	if (!isMobile) {
		await expect(
			page.getByRole("button", { name: "Change Gujarati translation" }),
		).toBeVisible();
	}
});

test("a language without a translation yet still shows the verse in its script", async ({
	page,
}) => {
	await readIn(page, { language: "kn" });
	await page.goto("/chapter/2/verse/47");
	const verse = page.locator("p.verse-sanskrit");
	await expect(verse).toHaveAttribute("data-script", "kannada");
	await expect(verse).toContainText("ಕರ್ಮಣ್ಯೇವಾಧಿಕಾರಸ್ತೇ");
	await expect(verse).toContainText("॥ ೨.೪೭ ॥");
	await expect(page.locator("[data-second-translation]")).toHaveCount(0);
});

test("no script makes the phone page wider than the screen", async ({
	page,
	isMobile,
}) => {
	test.skip(!isMobile, "Only a phone is narrow enough");
	for (const language of ["ta", "ml", "te", "kn", "gu", "bn", "or", "as"]) {
		await readIn(page, { language });
		for (const verse of ["2/verse/47", "11/verse/32"]) {
			await page.goto(`/chapter/${verse}`);
			await expect(page.locator("p.verse-sanskrit")).not.toHaveAttribute(
				"lang",
				"sa",
			);
			const overflow = await page.evaluate(
				() =>
					document.documentElement.scrollWidth -
					document.documentElement.clientWidth,
			);
			expect(overflow, `${language} ${verse}`).toBeLessThanOrEqual(0);
		}
	}
});

test("moving to the next verse in Tamil makes no request", async ({ page }) => {
	await readIn(page, { language: "ta" });
	await page.goto("/chapter/2/verse/47");
	await expect(page.locator("p.verse-sanskrit")).toHaveAttribute(
		"lang",
		"sa-Taml",
	);
	await page.waitForLoadState("networkidle");
	const dataRequests: string[] = [];
	page.on("request", (request) => {
		if (request.url().includes("/data/")) dataRequests.push(request.url());
	});
	await page.getByRole("link", { name: /^Next verse/ }).click();
	await expect(verseHeading(page, 2, 48)).toBeVisible();
	await expect(page.locator("p.verse-sanskrit")).toHaveAttribute(
		"lang",
		"sa-Taml",
	);
	expect(dataRequests).toEqual([]);
});

test("the chapter page offers Gandhi's own summary", async ({ page }) => {
	await readIn(page, { language: "gu" });
	await page.goto("/chapter/2");
	await page
		.getByRole("group", { name: "Summary language" })
		.getByText("Gujarati")
		.click();
	await expect(page.locator("#chapter-summary")).toHaveAttribute("lang", "gu");
	await expect(page.locator("#chapter-summary")).toContainText("મોહને વશ થઈ");
	await expect(
		page.getByText("From Mahatma Gandhi's Anasaktiyoga"),
	).toBeVisible();
});

test("search finds Bharati's Tamil, Gandhi's Gujarati and Sanskrit typed in Kannada", async ({
	page,
}) => {
	await page.goto("/search?q=தொழில் செய்யத்தான்");
	await expect(page.getByRole("link", { name: /^2\.47/ })).toBeVisible();
	await expect(page.getByText(/Subramania Bharati/).first()).toBeVisible();

	await page.goto("/search?q=કર્મને વિશે જ તને અધિકાર");
	await expect(
		page.getByRole("link", { name: /^2\.47/ }).first(),
	).toBeVisible();

	await page.goto("/search?q=ಕರ್ಮಣ್ಯೇವಾಧಿಕಾರಸ್ತೇ");
	await expect(
		page.getByRole("link", { name: /^2\.47/ }).first(),
	).toBeVisible();

	await page.goto("/search?q=૧૮.૬૬");
	await expect(
		page.getByRole("link", { name: /Go to verse.*18\.66/ }),
	).toBeVisible();
});

test("the reader in Tamil and its settings have no accessibility violations", async ({
	page,
}) => {
	await readIn(page, { language: "ta", translationOpen: true });
	await page.goto("/chapter/2/verse/47");
	await expect(page.locator("p.verse-sanskrit")).toHaveAttribute(
		"lang",
		"sa-Taml",
	);
	const check = async () => {
		const { violations } = await new AxeBuilder({ page })
			.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
			.analyze();
		expect(
			violations.map(
				(violation) =>
					`${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
			),
		).toEqual([]);
	};
	await check();
	await page.getByRole("button", { name: "Reading settings" }).click();
	await expect(
		page.getByRole("dialog", { name: "Reading settings" }),
	).toBeVisible();
	// Contrast is measured once the sheet has finished fading in.
	await page.waitForFunction(() =>
		document
			.getAnimations()
			.every((animation) => animation.playState !== "running"),
	);
	await check();
});

test.describe("offline", () => {
	test.use({ serviceWorkers: "allow" });

	test("a chapter read in Tamil reads in Tamil without a connection", async ({
		page,
		context,
	}) => {
		await readIn(page, { language: "ta", translationOpen: true });
		await page.goto("/chapter/2/verse/1");
		await expect(page.locator("p.verse-sanskrit")).toHaveAttribute(
			"lang",
			"sa-Taml",
		);
		await page.evaluate(async () => {
			await navigator.serviceWorker.ready;
			if (!navigator.serviceWorker.controller) {
				await new Promise((resolve) =>
					navigator.serviceWorker.addEventListener(
						"controllerchange",
						resolve,
						{
							once: true,
						},
					),
				);
			}
		});

		await context.setOffline(true);
		await page.goto("/chapter/2/verse/47");
		await expect(verseHeading(page, 2, 47)).toBeVisible();
		await expect(page.locator("p.verse-sanskrit")).toContainText(
			"கர்மண்யேவாதி⁴காரஸ்தே",
		);
		await expect(secondTranslation(page, "ta")).toContainText("தொழில் செய்யத்தான்");
	});
});
