import { beforeEach, describe, expect, it } from "vitest";
import {
	DEFAULT_PREFERENCES,
	PREFERENCES_STORAGE_KEY,
	usePreferences,
} from "./preferencesStore";

describe("usePreferences", () => {
	beforeEach(() => {
		localStorage.clear();
		usePreferences.setState(DEFAULT_PREFERENCES);
	});

	it("defaults to Swami Sivananda and Swami Ramsukhdas with every section closed", () => {
		expect(usePreferences.getState()).toMatchObject({
			englishTranslatorId: 16,
			hindiTranslatorId: 1,
			commentatorId: 16,
			sanskritSize: 1,
			translationSize: 1,
			showTransliteration: true,
			wordMeaningsOpen: false,
			translationOpen: false,
			commentaryOpen: false,
			language: "hi",
			verseInScript: true,
		});
	});

	it("saves choices by author id and leaves out the actions", () => {
		usePreferences.getState().setPreferences({
			englishTranslatorId: 19,
			commentatorId: 14,
			commentaryOpen: true,
			sanskritSize: 3,
		});

		const saved = JSON.parse(
			localStorage.getItem(PREFERENCES_STORAGE_KEY) ?? "null",
		);
		expect(saved.state).toEqual({
			...DEFAULT_PREFERENCES,
			englishTranslatorId: 19,
			commentatorId: 14,
			commentaryOpen: true,
			sanskritSize: 3,
		});
	});

	it("keeps choices saved before the newer settings existed", async () => {
		localStorage.setItem(
			PREFERENCES_STORAGE_KEY,
			JSON.stringify({
				state: {
					englishTranslatorId: 19,
					commentatorId: 14,
					showCommentary: true,
				},
				version: 1,
			}),
		);
		await usePreferences.persist.rehydrate();

		expect(usePreferences.getState()).toMatchObject({
			englishTranslatorId: 19,
			commentatorId: 14,
			hindiTranslatorId: 1,
			translationSize: 1,
		});
	});

	it("moves the old Hindi switch and open section to the language setting", async () => {
		localStorage.setItem(
			PREFERENCES_STORAGE_KEY,
			JSON.stringify({
				state: { showHindi: false, hindiOpen: true },
				version: 1,
			}),
		);
		await usePreferences.persist.rehydrate();
		expect(usePreferences.getState()).toMatchObject({
			language: "en",
			translationOpen: true,
		});
	});

	it("keeps Hindi for readers who had it on, and ignores an unknown language", async () => {
		localStorage.setItem(
			PREFERENCES_STORAGE_KEY,
			JSON.stringify({
				state: { showHindi: true, language: "xx" },
				version: 1,
			}),
		);
		await usePreferences.persist.rehydrate();
		expect(usePreferences.getState().language).toBe("hi");
	});

	it("remembers a chosen language and script setting", async () => {
		localStorage.setItem(
			PREFERENCES_STORAGE_KEY,
			JSON.stringify({
				state: { language: "ta", verseInScript: false },
				version: 1,
			}),
		);
		await usePreferences.persist.rehydrate();
		expect(usePreferences.getState()).toMatchObject({
			language: "ta",
			verseInScript: false,
		});
	});
});
