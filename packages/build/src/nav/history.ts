/**
 * The client's history entries, each of which records its position (`index`)
 * and scroll position (`scroll`) in `history.state`. The position lets a
 * back/forward navigation that a `beforeNavigate` handler cancels be undone,
 * by going back the other way.
 */

type EntryState = { index?: number; scroll?: number } | null;

/**
 * Kept on globalThis, like `$page`, so that every copy of this module (in the
 * client entry, and in `@torpor/build/nav`) shares it.
 */
const HISTORY_SYMBOL: unique symbol = Symbol.for("torp.History");
const shared: {
	/** The position of the history entry on screen. */
	currentIndex: number;
	/** Whether the next popstate is the undoing of a cancelled one. */
	undoing: boolean;
	/**
	 * Whether the document is about to be navigated on purpose (a fallback
	 * document load, after the navigation has already passed `beforeNavigate`),
	 * so unloading it shouldn't ask the handlers again.
	 */
	documentNavigation: boolean;
} =
	// @ts-ignore
	(globalThis[HISTORY_SYMBOL] ??= { currentIndex: 0, undoing: false, documentNavigation: false });

/** Records the position of the entry the page was loaded at. */
export function initHistory(): void {
	const entry = window.history.state as EntryState;
	shared.currentIndex = entry?.index ?? 0;
	window.history.replaceState({ ...entry, index: shared.currentIndex }, "", document.location.href);
}

/**
 * Adds a history entry for a page that has just been rendered, saving the
 * outgoing page's scroll position on its own entry, so that going (or coming)
 * back can restore it.
 */
export function pushEntry(url: URL | string): void {
	window.history.replaceState(
		{ ...(window.history.state as EntryState), index: shared.currentIndex, scroll: window.scrollY },
		"",
		document.location.href,
	);
	shared.currentIndex += 1;
	window.history.pushState({ index: shared.currentIndex, scroll: 0 }, "", url);
}

/** Replaces the current entry's url, keeping its state. */
export function replaceEntryUrl(url: string): void {
	window.history.replaceState(window.history.state, "", url);
}

/**
 * Handles the start of a popstate: returns false if it's the undoing of a
 * cancelled one, which should be ignored.
 */
export function startPopstate(): boolean {
	if (shared.undoing) {
		shared.undoing = false;
		return false;
	}
	return true;
}

/** Moves to the entry a popstate went to. */
export function acceptPopstate(): void {
	shared.currentIndex = (window.history.state as EntryState)?.index ?? 0;
}

/** Goes back to the entry that was on screen before a cancelled popstate. */
export function undoPopstate(): void {
	const index = (window.history.state as EntryState)?.index ?? 0;
	const delta = shared.currentIndex - index;
	if (delta !== 0) {
		shared.undoing = true;
		window.history.go(delta);
	}
}

/** Navigates the document, without asking the `beforeNavigate` handlers again. */
export function navigateDocument(href?: string): void {
	shared.documentNavigation = true;
	if (href === undefined) {
		window.location.reload();
	} else {
		window.location.href = href;
	}
}

/** Whether the document is being navigated on purpose (see `navigateDocument`). */
export function isDocumentNavigation(): boolean {
	return shared.documentNavigation;
}
