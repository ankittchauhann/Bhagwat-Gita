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
		context,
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
		const body = page.locator("dialog[open] [data-sheet-body]");
		const box = await body.boundingBox();
		if (!box) {
			throw new Error("The sheet has no body");
		}

		if (isMobile) {
			const cdp = await context.newCDPSession(page);
			await cdp.send("Input.synthesizeScrollGesture", {
				x: Math.round(box.x + box.width / 2),
				y: Math.round(box.y + box.height * 0.8),
				yDistance: -400,
				gestureSourceType: "touch",
				speed: 1500,
			});
		} else {
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
			await page.mouse.wheel(0, 400);
		}

		if (before.room > 0) {
			await expect
				.poll(async () => (await sheetState(page)).bodyScroll)
				.toBeGreaterThan(0);
		} else {
			// A sheet that fits has nothing to scroll; nothing else may move either.
			await page.waitForTimeout(300);
		}
		const after = await sheetState(page);
		if (isMobile) {
			expect(before.room).toBeGreaterThan(0);
		}
		expect(after.dialogScroll).toBe(0);
		expect(after.headerTop).toBe(before.headerTop);
		expect(after.pageScroll).toBe(before.pageScroll);
	});
}
