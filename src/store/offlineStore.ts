import { KEPT_EVENT, dataUrl, savedFileOf } from "@/lib/dataPaths";
import {
	type ChapterBrief,
	type DownloadSizes,
	type LanguageSizes,
	type ScriptSizes,
	loadDownloadSizes,
	loadLanguageSizes,
	loadScriptSizes,
} from "@/lib/gitaData";
import {
	type DownloadItem,
	type LanguageNeeds,
	type SavedState,
	askToKeepStorage,
	commentaryItems,
	offlineSupported,
	pruneOldCaches,
	readSavedState,
	removeDownloads,
	saveFiles,
	storageStatus,
	textItems,
	withLanguageSizes,
} from "@/lib/offline";
import { READER_LANGUAGE_INFO } from "@/lib/readerLanguages";
import { create } from "zustand";
import { usePreferences } from "./preferencesStore";

function languageNeeds(): LanguageNeeds {
	const { language, verseInScript } = usePreferences.getState();
	const info = READER_LANGUAGE_INFO[language];
	return {
		translation:
			info.translation && info.translation !== "hindi"
				? info.translation
				: null,
		script: verseInScript ? info.script : null,
	};
}

let sizeFiles: Promise<
	[DownloadSizes | null, LanguageSizes | null, ScriptSizes | null]
> | null = null;

function loadSizes() {
	sizeFiles ??= Promise.all([
		loadDownloadSizes().catch(() => null),
		loadLanguageSizes().catch(() => null),
		loadScriptSizes().catch(() => null),
	]).then((files) => {
		if (!files[0]) {
			sizeFiles = null;
		}
		return files;
	});
	return sizeFiles;
}

export type DownloadTarget =
	| { kind: "chapter"; chapter: number }
	| { kind: "text" }
	| { kind: "commentary" };

export interface DownloadJob {
	target: DownloadTarget;
	done: number;
	total: number;
	status: "running" | "failed";
}

interface OfflineState extends SavedState {
	supported: boolean;
	loaded: boolean;
	sizes: DownloadSizes | null;
	usage: number | null;
	persisted: boolean;
	job: DownloadJob | null;
	refresh: () => Promise<void>;
	downloadChapter: (chapter: ChapterBrief) => Promise<void>;
	downloadAllText: (chapters: ChapterBrief[]) => Promise<void>;
	downloadAllCommentary: (chapters: ChapterBrief[]) => Promise<void>;
	stop: () => void;
	removeAll: () => Promise<void>;
}

let running: AbortController | null = null;

export const useOfflineStore = create<OfflineState>()((set, get) => {
	const run = async (target: DownloadTarget, items: DownloadItem[]) => {
		if (running) {
			return;
		}
		const controller = new AbortController();
		running = controller;
		// After Stop, a new download may already be running; this one must not touch its state.
		const current = () => running === controller;
		set({ job: { target, done: 0, total: items.length, status: "running" } });
		askToKeepStorage();
		try {
			await saveFiles(items, {
				signal: controller.signal,
				onProgress: (done, total) => {
					if (current()) {
						set({ job: { target, done, total, status: "running" } });
					}
				},
			});
			if (current()) {
				set({ job: null });
			}
		} catch {
			if (current()) {
				set(({ job }) => ({ job: job && { ...job, status: "failed" } }));
			}
		} finally {
			if (current()) {
				running = null;
			}
			await get().refresh();
		}
	};

	return {
		supported: false,
		loaded: false,
		text: new Set(),
		commentary: new Map(),
		sizes: null,
		usage: null,
		persisted: false,
		job: null,
		refresh: async () => {
			if (!get().supported) {
				return;
			}
			try {
				const needs = languageNeeds();
				const [saved, storage, [sizes, languageSizes, scriptSizes]] =
					await Promise.all([
						readSavedState(needs),
						storageStatus(),
						loadSizes(),
					]);
				set({
					...saved,
					...storage,
					sizes:
						sizes &&
						withLanguageSizes(sizes, needs, languageSizes, scriptSizes),
					loaded: true,
				});
			} catch {
				set({ loaded: true });
			}
		},
		downloadChapter: (chapter) =>
			run({ kind: "chapter", chapter: chapter.number }, [
				...textItems([chapter.number], languageNeeds()),
				...commentaryItems(chapter),
			]),
		downloadAllText: (chapters) =>
			run(
				{ kind: "text" },
				textItems(
					chapters.map((chapter) => chapter.number),
					languageNeeds(),
				),
			),
		downloadAllCommentary: (chapters) =>
			run(
				{ kind: "commentary" },
				chapters.flatMap((chapter) => [
					...textItems([chapter.number], languageNeeds()),
					...commentaryItems(chapter),
				]),
			),
		stop: () => {
			running?.abort();
			running = null;
			set({ job: null });
		},
		removeAll: async () => {
			get().stop();
			await removeDownloads();
			await get().refresh();
		},
	};
});

// Unsupported at first, as on the server, so hydration matches.
if (typeof window !== "undefined") {
	useOfflineStore.setState({ supported: offlineSupported() });
}

let started: Promise<void> | null = null;

function noteKept(path: string) {
	const file = savedFileOf(dataUrl(path));
	if (!file) {
		return;
	}
	const { text, commentary } = useOfflineStore.getState();
	const { translation, script } = languageNeeds();
	if (file.kind === "chapter") {
		// With a language chosen, the refresh that follows checks its files too.
		if (translation || script) {
			return;
		}
		useOfflineStore.setState({ text: new Set(text).add(file.chapter) });
	} else {
		useOfflineStore.setState({
			commentary: new Map(commentary).set(
				file.chapter,
				(commentary.get(file.chapter) ?? 0) + 1,
			),
		});
	}
}

// Started from __root.tsx, before any page reads the saved state.
export function startOfflineLibrary() {
	if (!started) {
		if (!offlineSupported()) {
			started = Promise.resolve();
			return started;
		}
		pruneOldCaches().catch(() => {});
		let timer: ReturnType<typeof setTimeout> | undefined;
		window.addEventListener(KEPT_EVENT, (event) => {
			noteKept((event as CustomEvent<string>).detail);
			clearTimeout(timer);
			timer = setTimeout(() => useOfflineStore.getState().refresh(), 1000);
		});
		navigator.serviceWorker?.ready
			.then(() => useOfflineStore.getState().refresh())
			.catch(() => {});
		usePreferences.subscribe((state, previous) => {
			if (
				state.language !== previous.language ||
				state.verseInScript !== previous.verseInScript
			) {
				useOfflineStore.getState().refresh();
			}
		});
		started = useOfflineStore.getState().refresh();
	}
	return started;
}

export function useOfflineLibrary() {
	return useOfflineStore();
}
