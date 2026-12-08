import manifest from "@torpor/build/manifest";
import { setUrlRewriter } from "@torpor/view";
import isSamePageNavigation from "../nav/isSamePageNavigation.ts";
import loadData from "../nav/loadData.ts";
import navigate from "../nav/navigate.ts";
import type { NavigationResult } from "../nav/navigate.ts";
import {
	acceptPopstate,
	initHistory,
	isDocumentNavigation,
	navigateDocument,
	pushEntry,
	startPopstate,
	undoPopstate,
} from "../nav/history.ts";
import { hasBeforeNavigate, runBeforeNavigate } from "../nav/lifecycle.ts";
import handleNavigationFailure from "../nav/navigationFailure.ts";
import $page from "../state/$page.ts";
import client from "../state/client";
import type LayoutPath from "../types/LayoutPath";
import type PageEndPoint from "../types/PageEndPoint";
import Router from "./Router.ts";
import { addBaseToPath, getBasePath, setBasePath } from "./basePath.ts";

setBasePath(manifest.base);

// Markup is written base-free: the server adds the base to the links in its
// HTML, and this adds it to the ones the client sets (dynamic attributes,
// and pages and branches rendered on the client)
const base = getBasePath();
if (base) {
	setUrlRewriter((url) => addBaseToPath(url, base));
}

// Build the router from the Site object created by the user
const router = new Router();
router.addPages(manifest.routes);

// Put it in client state so that it can be accessed from navigate. We can't
// just import it to navigate because that gets built by tsdown, without Vite
// and the manifest
client.router = router;
client.viewTransitions = manifest.viewTransitions ?? false;
client.staticData = manifest.staticData ?? false;

// Intercept clicks on links
window.addEventListener("click", async (e) => {
	const link = getLink(e.target);
	if (link) {
		if (ignoreAnchorMouseEvent(link, e)) {
			return;
		}

		e.preventDefault();

		const href = link.href;
		const url = new URL(href);

		let result: NavigationResult;
		try {
			result = await navigate(url);
		} catch (error) {
			// `navigate` already catches its own failures, but never let an
			// unexpected throw swallow the fallback
			console.error(error);
			result = { type: "failed", error };
		}
		if (result.type === "rendered") {
			pushEntry(url);
		} else if (result.type === "superseded" || result.type === "cancelled") {
			// A newer navigation won; it owns the history entry and the page,
			// so do nothing (in particular, don't fall back to a document load).
			// Or a `beforeNavigate` handler kept the page on screen
			return;
		} else if (handleNavigationFailure(href, result) === "document") {
			navigateDocument(href);
		}
	}
});

// Intercept mouseover/focus/touchstart on links for prefetching
// TODO: settings e.g. <a href="" data-tb-prefetch="eager"/"visible"/"hover"/"touch">
window.addEventListener("mouseover", maybePrefetch);
window.addEventListener("touchstart", maybePrefetch);
// Keyboard focus, and the press-down that precedes a click (a fast click can
// land before any hover), warm the target too, so the navigation can await the
// same in-flight request rather than starting its own
window.addEventListener("focusin", maybePrefetch);
window.addEventListener("pointerdown", maybePrefetch);

async function maybePrefetch(e: Event) {
	const link = getLink(e.target);
	if (link) {
		if (ignoreAnchorMouseEvent(link, e)) {
			return;
		}

		const href = link.href;
		const url = new URL(href);

		const path = url.pathname;
		// Nothing to warm for the page we're already on
		if (path === document.location.pathname) {
			return;
		}

		const query = url.searchParams;
		const route = router.match(path, query);
		if (route) {
			const handler = route.handler;
			const params = route.params || {};

			try {
				// A route with no client endpoint (a pure `+server` route) has
				// nothing to prefetch
				const clientEndPoint: PageEndPoint | undefined = handler.endPoint
					? (await handler.endPoint())?.default
					: undefined;
				if (!clientEndPoint?.component) {
					return;
				}

				// Just dummy this up
				let newStack: LayoutPath[] = [];

				await loadData(handler, params, path, query, newStack, clientEndPoint, true);
			} catch {
				// A prefetch is best-effort: the real navigation retries
			}
		}
	}
}

function getLink(target: EventTarget | null): HTMLAnchorElement | undefined {
	// The target may be a child element of the link (e.g. an icon inside it),
	// so walk up to the nearest actual link. Fragment-only links (href="#...")
	// are left to the browser's native jump-to-anchor behavior
	if (!(target instanceof Element)) return;
	const link = target.closest("a[href]");
	if (link?.getAttribute("href")?.startsWith("#")) return;
	return (link as HTMLAnchorElement) ?? undefined;
}

function ignoreAnchorMouseEvent(link: HTMLAnchorElement, e: Event) {
	// Ignore the event if it was already handled (e.g. a user handler calling
	// preventDefault), a modifier key is pressed, the target is not "_self"
	// (e.g. "_blank"), rel="external", it's a download link, or it's in a
	// contenteditable region
	const mouse = e as MouseEvent;
	return (
		e.defaultPrevented ||
		mouse.altKey ||
		mouse.ctrlKey ||
		mouse.metaKey ||
		mouse.shiftKey ||
		(link.target && link.target !== "_self") ||
		link.rel === "external" ||
		link.hasAttribute("download") ||
		link.isContentEditable
	);
}

// Listen for changes to the URL that occur when the user navigates using the
// back or forward buttons
window.addEventListener("popstate", async () => {
	// Going back to where we were, after a `beforeNavigate` handler cancelled
	// the last back/forward move
	if (!startPopstate()) {
		return;
	}
	// A fragment navigation within the page on screen (a `#hash` link click,
	// or back/forward between two hash entries) fires popstate too, but the
	// browser owns it: it has already moved the history entry and scrolled
	// to the target anchor. Re-rendering would rebuild the page and restore
	// the saved (or default) scroll position, undoing the jump
	if (isSamePageNavigation(document.location)) {
		return;
	}
	const result = await navigateToLocation(document.location);
	if (result.type === "cancelled") {
		// The url has already moved: move it back
		undoPopstate();
		return;
	}
	acceptPopstate();
	if (result.type === "superseded") {
		// A newer navigation (another popstate, or a click) owns the url; it
		// handles the page and the scroll position
		return;
	}
	if (result.type !== "rendered") {
		// TODO: keep the page and notify the app when offline, like a click
		// failure; the url has already moved here, so that needs a history fix
		navigateDocument();
		return;
	}
	// Restore the scroll position that was saved on the history entry
	requestAnimationFrame(() => {
		const state = window.history.state as { scroll?: number } | null;
		window.scrollTo(0, state?.scroll ?? 0);
	});
});

// Ask the `beforeNavigate` handlers before the document is unloaded (the tab
// closed, a url typed, a link to another site), unless it's a document load
// that a navigation already asked them about. Cancelling it makes the browser
// ask the user whether to leave
window.addEventListener("beforeunload", (e) => {
	if (isDocumentNavigation() || !hasBeforeNavigate()) {
		return;
	}
	if (runBeforeNavigate({ from: $page.url, to: null, type: "leave" })) {
		e.preventDefault();
		// For older browsers
		e.returnValue = "";
	}
});

// Do the initial navigation and hydration
initHistory();
await navigateToLocation(document.location, true);

async function navigateToLocation(
	location: Location,
	firstTime = false,
): Promise<NavigationResult> {
	// Reset $page on submit and link navigation
	// TODO: Should we put data in $page.data??
	$page.form = undefined;

	return await navigate(new URL(location.toString()), firstTime, firstTime ? "enter" : "popstate");
}
