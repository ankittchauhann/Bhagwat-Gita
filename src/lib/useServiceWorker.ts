import { useEffect, useRef, useState } from "react";
import type { Workbox } from "workbox-window";

const HOUR = 60 * 60 * 1000;

export function useServiceWorker() {
	const [needRefresh, setNeedRefresh] = useState(false);
	const [offlineReady, setOfflineReady] = useState(false);
	const workbox = useRef<Workbox | null>(null);

	useEffect(() => {
		if (!import.meta.env.PROD || !("serviceWorker" in navigator)) {
			return;
		}
		let timer: ReturnType<typeof setInterval> | undefined;
		const register = async () => {
			const { Workbox } = await import("workbox-window");
			const worker = new Workbox("/sw.js", { scope: "/" });
			worker.addEventListener("waiting", () => setNeedRefresh(true));
			worker.addEventListener("activated", (event) => {
				if (!event.isUpdate) {
					setOfflineReady(true);
				}
			});
			workbox.current = worker;
			const registration = await worker.register();
			timer = setInterval(() => {
				if (navigator.onLine) {
					registration?.update().catch(() => {});
				}
			}, HOUR);
		};
		const start = () => {
			register().catch(() => {});
		};
		if (document.readyState === "complete") {
			start();
		} else {
			window.addEventListener("load", start, { once: true });
		}
		return () => {
			window.removeEventListener("load", start);
			clearInterval(timer);
		};
	}, []);

	const updateServiceWorker = () => {
		const worker = workbox.current;
		if (!worker) {
			return;
		}
		worker.addEventListener("controlling", () => window.location.reload());
		worker.messageSkipWaiting();
	};

	return {
		needRefresh: [needRefresh, setNeedRefresh] as const,
		offlineReady: [offlineReady, setOfflineReady] as const,
		updateServiceWorker,
	};
}
