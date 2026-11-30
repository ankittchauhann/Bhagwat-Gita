import { useSyncExternalStore } from "react";

const noChange = () => () => {};

// False on the server and during hydration, true afterwards.
export function useHydrated() {
	return useSyncExternalStore(
		noChange,
		() => true,
		() => false,
	);
}
