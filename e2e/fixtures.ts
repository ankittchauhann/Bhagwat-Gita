import { test as base, expect } from "@playwright/test";

export { expect };

// The page hydrates in its own Suspense boundary after the root's mark, so wait for <main> too.
export const test = base.extend({
	page: async ({ page }, use) => {
		const hydrated = () =>
			page.waitForFunction(() => {
				const main = document.querySelector("main");
				return (
					document.documentElement.dataset.hydrated === "true" &&
					main !== null &&
					Object.keys(main).some((key) => key.startsWith("__reactFiber"))
				);
			});
		const goto = page.goto.bind(page);
		page.goto = async (url, options) => {
			const response = await goto(url, options);
			await hydrated();
			return response;
		};
		const reload = page.reload.bind(page);
		page.reload = async (options) => {
			const response = await reload(options);
			await hydrated();
			return response;
		};
		await use(page);
	},
});
