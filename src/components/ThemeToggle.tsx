import { IconButton } from "@/components/ui/button";
import { applyThemeSetting } from "@/lib/theme";
import { Moon } from "lucide-react";
import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
	const observer = new MutationObserver(onChange);
	observer.observe(document.documentElement, { attributeFilter: ["class"] });
	return () => observer.disconnect();
}

function useDarkTheme() {
	return useSyncExternalStore(
		subscribe,
		() => document.documentElement.classList.contains("dark"),
		() => false,
	);
}

export function ThemeToggle() {
	const isDark = useDarkTheme();

	return (
		<IconButton
			label="Dark theme"
			aria-pressed={isDark}
			onClick={() => applyThemeSetting(isDark ? "light" : "dark")}
		>
			<Moon aria-hidden="true" fill={isDark ? "currentColor" : "none"} />
		</IconButton>
	);
}
