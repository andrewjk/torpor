import { $run, isServer } from "@torpor/view";
import type PageNavigation from "../types/PageNavigation";
import type { BeforeNavigation } from "../types/PageNavigation";

type BeforeHandler = (navigation: BeforeNavigation) => void;
type AfterHandler = (navigation: PageNavigation) => void;

// Kept on globalThis, like `$page`, so that the copy of this module in the
// client entry and the one in `@torpor/build/nav` (imported by the app) share
// the same handlers
const HANDLERS_SYMBOL: unique symbol = Symbol.for("torp.NavigationHandlers");
const handlers: { before: Set<BeforeHandler>; after: Set<AfterHandler> } =
	// @ts-ignore
	(globalThis[HANDLERS_SYMBOL] ??= { before: new Set(), after: new Set() });
const beforeHandlers = handlers.before;
const afterHandlers = handlers.after;

/**
 * Runs a function before each navigation, which it can cancel, e.g. to stop
 * the user leaving a page with unsaved changes:
 *
 * ```ts
 * beforeNavigate((navigation) => {
 * 	if ($state.dirty && !confirm("Leave without saving?")) {
 * 		navigation.cancel();
 * 	}
 * });
 * ```
 *
 * It runs for links, `load()`, `reload()` and the back and forward buttons,
 * and when the document is being unloaded (`type: "leave"`), when cancelling
 * makes the browser ask the user whether to leave. (It doesn't run for the
 * page's first load, or for the render that follows a form submission.)
 *
 * Called while a component renders, it's removed when the component is.
 *
 * @returns A function that removes it
 */
export function beforeNavigate(handler: BeforeHandler): () => void {
	return register(beforeHandlers, handler);
}

/**
 * Runs a function after each navigation has rendered its page, including the
 * page's first load (`type: "enter"`), e.g. to record a page view.
 *
 * Called while a component renders, it's removed when the component is. A
 * component's own handler also runs for the navigation that rendered it.
 *
 * @returns A function that removes it
 */
export function afterNavigate(handler: AfterHandler): () => void {
	return register(afterHandlers, handler);
}

function register<T>(handlers: Set<T>, handler: T): () => void {
	const remove = () => {
		handlers.delete(handler);
	};
	// Navigation only happens in the browser, and a server render's handlers
	// would never be removed
	if (isServer) return remove;
	handlers.add(handler);
	// Inside a component, this effect is cleaned up along with it
	$run(() => remove);
	return remove;
}

/**
 * Runs the `beforeNavigate` handlers, and returns whether one of them
 * cancelled the navigation.
 */
export function runBeforeNavigate(navigation: PageNavigation): boolean {
	let cancelled = false;
	const before: BeforeNavigation = {
		...navigation,
		cancel() {
			cancelled = true;
		},
	};
	// A copy, so that a handler added by another isn't run this time
	for (const handler of Array.from(beforeHandlers)) {
		try {
			handler(before);
		} catch (error) {
			console.error(error);
		}
	}
	return cancelled;
}

/** Runs the `afterNavigate` handlers. */
export function runAfterNavigate(navigation: PageNavigation): void {
	// A copy, so that a handler added by another isn't run this time. (The
	// page that was rendered has already added its own, so they run.)
	for (const handler of Array.from(afterHandlers)) {
		try {
			handler(navigation);
		} catch (error) {
			console.error(error);
		}
	}
}

/** Whether any `beforeNavigate` handlers are registered. */
export function hasBeforeNavigate(): boolean {
	return beforeHandlers.size > 0;
}
