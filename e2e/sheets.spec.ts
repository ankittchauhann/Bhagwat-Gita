import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

const SHEETS = [
	{
		name: "Reading settings",
		url: "/chapter/1/verse/1",
		open: (page: Page) =>
			page.getByRole("button", { name: "Reading settings" }).click(),
	},
	{
		name: "the verse grid of a long chapter",
		url: "/chapter/18/verse/1",
		open: (page: Page) =>
			page.getByRole("button", { name: /choose a verse/ }).click(),
	},
];

function sheetState(page: Page) {
	return page.evaluate(() => {
		const dialog = document.querySelector("dialog[open]") as HTMLElement;
		const body = dialog.querySelector("[data-sheet-body]") as HTMLElement;
		return {
			pageScroll: Math.round(window.scrollY),
			dialogScroll: dialog.scrollTop,
			dialogOverflow: dialog.scrollHeight - dialog.clientHeight,
			bodyScroll: body.scrollTop,
			room: body.scrollHeight - body.clientHeight,
			headerTop: Math.round(
				(dialog.querySelector("h2") as HTMLElement).getBoundingClientRect().top,
			),
		};
	});
}

for (const sheet of SHEETS) {
	test(`${sheet.name} scrolls inside its sheet, with the header and the page behind kept still`, async ({
		page,
		isMobile,
	}) => {
		await page.goto(sheet.url);
		await sheet.open(page);
		await expect(page.getByRole("dialog")).toBeVisible();
		await page.waitForFunction(() =>
			document
				.getAnimations()
				.every((animation) => animation.playState !== "running"),
		);
		const before = await sheetState(page);
		// The list is the scroll area and the sheet never overflows: without both, touch cannot scroll it.
		expect(before.dialogOverflow).toBe(0);
		if (isMobile) {
			expect(before.room).toBeGreaterThan(0);
		}

		const body = page.locator("dialog[open] [data-sheet-body]");
		const box = await body.boundingBox();
		if (!box) {
			throw new Error("The sheet has no body");
		}
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.wheel(0, 400);

		if (before.room > 0) {
			await expect
				.poll(async () => (await sheetState(page)).bodyScroll)
				.toBeGreaterThan(0);
		} else {
			// A sheet that fits has nothing to scroll; nothing else may move either.
			await page.waitForTimeout(300);
		}
		const after = await sheetState(page);
		expect(after.dialogScroll).toBe(0);
		expect(after.headerTop).toBe(before.headerTop);
		expect(after.pageScroll).toBe(before.pageScroll);
	});
}
