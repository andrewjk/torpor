import { $batch, $watch, clearLayoutSlot, fillLayoutSlot, hydrate } from "@torpor/view";
import { type Component, type SlotRender } from "@torpor/view";
import { mount, unmount } from "@torpor/view";
import $page from "../state/$page";
import client from "../state/client";
import { localePrefix } from "../site/locale";
import { stripPagePrefix } from "../site/pagePrefix";
import findErrorRoute from "../site/findErrorRoute";
import type LayoutPath from "../types/LayoutPath";
import type PageEndPoint from "../types/PageEndPoint";
import type PageNavigation from "../types/PageNavigation";
import type { NavigationType } from "../types/PageNavigation";
import parseErrorStatus from "../utils/parseErrorStatus";
import searchParamsToRecord from "../utils/searchParamsToRecord";
import formSubmit from "./formSubmit";
import { replaceEntryUrl } from "./history";
import { runAfterNavigate, runBeforeNavigate } from "./lifecycle";
import loadData, { errorLayoutStack } from "./loadData";

/**
 * What a navigation did, so its caller knows whether the page is rendered or
 * the document has to take over.
 *
 * - `rendered`: the route (or its nearest error page) is in place.
 * - `server-only`: the route has no client component (e.g. a `+server` route),
 *   so only a document load can handle it.
 * - `redirect`: a load redirected, which a fetch can't follow.
 * - `failed`: nothing rendered; the caller keeps the current page and decides
 *   between a document load and telling the app (see `handleNavigationFailure`).
 * - `superseded`: a newer navigation started before this one finished and owns
 *   the result, so the caller should do nothing (in particular, it must not
 *   push a history entry or fall back to a document load).
 * - `cancelled`: a `beforeNavigate` handler cancelled it before it started, so
 *   the page on screen stays (and the caller undoes a back/forward move).
 */
export type NavigationResult =
	| { type: "rendered" }
	| { type: "server-only" }
	| { type: "redirect" }
	| { type: "failed"; error?: unknown }
	| { type: "superseded" }
	| { type: "cancelled" };

/**
 * The newest navigation's id. Each `navigate` bumps it; anything older is
 * superseded and must not commit `$page`, `client.layoutStack` or the DOM.
 */
let latestNavigation = 0;

/**
 * Aborts the newest navigation's in-flight data request when a newer one
 * starts. That's what keeps a slow (or hung) `/~server` request from delaying
 * the navigation that follows it.
 */
let activeController: AbortController | undefined;

/**
 * Loads and renders the page at a url.
 *
 * @param rawUrl The url, with the site's base path
 * @param withHydration Whether this is the first load, hydrating the server's
 *   page
 * @param type What started the navigation, for `$page.navigating` and the
 *   `beforeNavigate`/`afterNavigate` handlers
 */
export default function navigate(
	rawUrl: URL,
	withHydration = false,
	type: NavigationType = withHydration ? "enter" : "link",
): Promise<NavigationResult> {
	const navigation: PageNavigation = {
		from: withHydration ? null : $page.url,
		to: stripPagePrefix(rawUrl)?.url ?? rawUrl,
		type,
	};
	if (!withHydration) {
		// The render that follows a form submission can't be cancelled: the
		// submission has already happened
		if (type !== "form" && runBeforeNavigate(navigation)) {
			return Promise.resolve(CANCELLED);
		}
		$page.navigating = navigation;
	}

	const id = ++latestNavigation;

	// The newest navigation wins: abort the previous one's data request and
	// let its commit checks drop it when it settles. Loading is no longer
	// serialized, so the navigation that follows doesn't wait for a slow
	// request; only the commit is (it runs synchronously after the checks).
	activeController?.abort();
	const controller = new AbortController();
	activeController = controller;

	const result = navigateNow(rawUrl, withHydration, id, controller.signal, navigation);
	const clearController = () => {
		if (activeController === controller) activeController = undefined;
	};
	// Clear the controller only if a newer navigation hasn't replaced it
	void result.then(clearController, clearController);
	return result;
}

function isSuperseded(id: number, signal: AbortSignal): boolean {
	return id !== latestNavigation || signal.aborted;
}

const SUPERSEDED: NavigationResult = { type: "superseded" };
const CANCELLED: NavigationResult = { type: "cancelled" };

async function navigateNow(
	rawUrl: URL,
	withHydration: boolean,
	id: number,
	signal: AbortSignal,
	navigation: PageNavigation,
): Promise<NavigationResult> {
	// A failed route-module import (e.g. a stale dev dep hash), a throwing
	// load or a failed render must not reject the click handler's promise: the
	// caller's fallback would never run and the link would appear dead.
	let result: NavigationResult;
	try {
		result = await renderNavigation(rawUrl, withHydration, id, signal, navigation);
	} catch (error) {
		// An aborted request (or a failure that lands after a newer navigation
		// started) belongs to the newer navigation, not this one
		if (isSuperseded(id, signal)) return SUPERSEDED;
		console.error(error);
		result = { type: "failed", error };
	}
	if (result.type === "superseded") return result;
	// A rendered navigation stops navigating when its page is committed (see
	// `render` in renderNavigation); anything else stops now
	if (result.type !== "rendered" && $page.navigating === navigation) {
		$page.navigating = null;
	}
	// `$page` (url, status, error, meta, search) is only written in the
	// commit, so a navigation that doesn't render leaves it pointing at the
	// page still on screen
	return result;
}

async function renderNavigation(
	rawUrl: URL,
	withHydration: boolean,
	id: number,
	signal: AbortSignal,
	navigation: PageNavigation,
): Promise<NavigationResult> {
	// Another navigation started before this one got to run
	if (isSuperseded(id, signal)) return SUPERSEDED;

	let parent = document.getElementById("app");
	if (!parent) {
		// TODO: 500
		console.log("500");
		return { type: "failed" };
	}

	// The base path (and the locale) are stripped before matching (routes are
	// base-free), but kept in browser state: the caller pushes the original
	// URL. When the url doesn't carry the base there will be no matching
	// route anyway
	const stripped = stripPagePrefix(rawUrl);
	const url = stripped?.url ?? rawUrl;
	const { i18n } = client;
	if (i18n && stripped) {
		// A locale-free path from code (`load("/about")`) stays in the page's
		// locale; a link without one is in the default locale
		const locale =
			stripped.locale ??
			(navigation.type === "goto"
				? client.locale
				: i18n.prefixDefaultLocale
					? undefined
					: i18n.defaultLocale);
		// Another locale is another document (its links and cached templates
		// are in its own locale), as is a url the server redirects (one with
		// the default locale's prefix, or without one when every locale has
		// one)
		if (
			locale === undefined ||
			locale !== client.locale ||
			(stripped.locale !== undefined && localePrefix(stripped.locale, i18n) === "")
		) {
			return { type: "server-only" };
		}
	}
	const path = url.pathname;
	const query = url.searchParams;

	//console.log(`navigating to '${path}'${query.size ? ` with ${query}` : ""}`);

	let route = client.router.match(path, query);

	// The page state for the new page. It's written to `$page` in the
	// synchronous commit with the DOM, not now: the outgoing page stays
	// mounted while the endpoint and data load, and anything it derives from
	// `$page` (active links, a nav built from the path) must not flip before
	// its page is replaced. `$page.navigating.to` says where a navigation is
	// going, for anything that wants to show it early
	let pageStatus: number;
	let pageError: { message: string };
	if (route) {
		if (path.endsWith("/_error")) {
			// A direct visit to the error page (e.g. a bookmark of the url it
			// used to be redirected to). Make it look a bit classier by
			// stripping the query, which carries the status and message
			pageStatus = parseErrorStatus(query.get("status"));
			pageError = { message: query.get("message") ?? "" };
			replaceEntryUrl(rawUrl.toString().split("?")[0]);
		} else {
			pageStatus = 200;
			pageError = { message: "" };
		}
	} else {
		// There's no page at this url -- render the nearest error page at it,
		// so the address bar keeps the url the user asked for: a transient
		// failure can be refreshed, and a typo can be seen and fixed
		const errorPath = findErrorRoute(client.router, path);
		const errorRoute = errorPath && client.router.matchPath(errorPath, query);
		if (!errorRoute) {
			// Leave the current page alone; the caller falls back to a full
			// page load, and the server renders the error page (or passes the
			// raw response through, when it has no error page)
			return { type: "failed" };
		}
		route = errorRoute;
		pageStatus = 404;
		pageError = { message: "Not found" };
	}
	let handler = route.handler;
	let params = route.params || {};

	// There must be a client endpoint with a component. Routes with no client
	// component (a pure `+server` route like `/logout`) can't be rendered
	// client-side, so report `server-only` and let the caller do a full page
	// load
	let clientEndPoint: PageEndPoint | undefined = handler.endPoint
		? (await handler.endPoint())?.default
		: undefined;
	if (isSuperseded(id, signal)) return SUPERSEDED;
	if (!clientEndPoint?.component && clientEndPoint?.render !== "server") {
		return { type: "server-only" };
	}

	// The page's static meta for layouts (`$page.meta`), replaced on every
	// navigation -- including the error-page render below, so a layout
	// branching on `$page.meta` follows the page actually being shown
	let pageMeta = clientEndPoint.meta;

	let newLayoutStack: LayoutPath[] = [];

	// Pass the data into $props
	// TODO: Don't load if this is the first time -- it should have been passed
	// to us, somehow...
	// A reload or the render after a form action wants fresh data, not what
	// a `staleTime` kept
	const useCache = navigation.type !== "reload" && navigation.type !== "form";
	const result = await loadData(
		handler,
		params,
		path,
		query,
		newLayoutStack,
		clientEndPoint,
		false,
		signal,
		useCache,
	);
	if (isSuperseded(id, signal)) return SUPERSEDED;
	if (result === undefined) {
		// A load redirected: the client can't follow it through fetch, so the
		// caller falls back to a full page load, which does
		return { type: "redirect" };
	}
	let data = result.data;
	let pageSearch = result.search ?? searchParamsToRecord(query);
	// Whether this navigation is an error page rendered over the layouts
	// already on screen (their data can't load), in which case the reused
	// layouts' props are left pointing at the last good page's data
	let errorRender = false;
	// A page rendered on the server only: the server sends its HTML (when
	// navigating to it) and meta, instead of its data
	let serverPageHtml: string | undefined;
	// (Its code is only loaded by sites that have server pages)
	let serverPage: typeof import("./serverPage") | undefined;
	let serverPageTitle: string | undefined;
	if (clientEndPoint.render === "server" && !result.error) {
		const page = result.page;
		// Without its HTML (e.g. from an older static data file), only a
		// document load can show it
		if (!withHydration && page?.html === undefined) return { type: "server-only" };
		serverPage = await import("./serverPage");
		if (!withHydration) serverPageTitle = await serverPage.addPageHead(page!.head);
		if (isSuperseded(id, signal)) return SUPERSEDED;
		serverPageHtml = page?.html ?? "";
		pageMeta = page?.meta as typeof pageMeta;
	}
	if (result.error) {
		if (withHydration) {
			// The server rendered this page fine moments ago -- keep its
			// markup rather than hydrating an error page over it
			return { type: "failed" };
		}
		// The load failed -- render the nearest error page at this url, so
		// the address bar keeps the url the user asked for: a transient
		// failure (a random db hiccup, say) can be retried with a refresh
		const errorPath = findErrorRoute(client.router, path);
		const errorRoute = errorPath && client.router.matchPath(errorPath, query);
		if (!errorRoute) {
			// No error page -- the caller falls back to a full page load,
			// where the server passes the error response through
			return { type: "failed" };
		}
		route = errorRoute;
		handler = errorRoute.handler;
		params = errorRoute.params || {};
		clientEndPoint = handler.endPoint ? (await handler.endPoint())?.default : undefined;
		if (isSuperseded(id, signal)) return SUPERSEDED;
		if (!clientEndPoint?.component) {
			return { type: "failed" };
		}
		pageMeta = clientEndPoint.meta;

		pageStatus = result.error.status;
		pageError = { message: result.error.message };

		// The error page starts fresh: drop the layouts collected for the
		// route that failed (the error route's own layouts are loaded into
		// the empty stack, reusing whatever the current page shares)
		newLayoutStack = [];
		const errorResult = await loadData(
			handler,
			params,
			path,
			query,
			newLayoutStack,
			clientEndPoint,
			false,
			signal,
			false,
		);
		if (isSuperseded(id, signal)) return SUPERSEDED;
		if (errorResult === undefined) {
			// The error page's own load redirected: only a document load can
			// follow it
			return { type: "redirect" };
		}
		if (errorResult.error) {
			// The error page's own data can't load either (offline, or the
			// server is down). Render it over the shell with the layouts and
			// data that are already on screen rather than blanking the page
			// with a document load that would fail too.
			newLayoutStack = errorLayoutStack(handler, params);
			data = {};
			// The layouts staying on screen keep the last good page's data:
			// pointing them at the error page's (empty) data would blank the
			// header/navigation while the error is up
			errorRender = true;
		} else {
			data = errorResult.data;
		}
	}
	// From here on there are no awaits until the synchronous commit, so a
	// newer navigation can no longer interleave. Drop out if one started
	// while a module/load was in flight.
	if (isSuperseded(id, signal)) return SUPERSEDED;

	// We may have form data from a no-JS form action re-render, in a JSON
	// script (or, in a page rendered by an older server, a hidden input)
	let formElement = document.getElementById("t-form-data");
	let form: Record<string, string> | undefined;
	if (formElement) {
		form = JSON.parse(
			formElement instanceof HTMLInputElement ? formElement.value : (formElement.textContent ?? ""),
		);
		$page.form = form;
		$page.formAction = formElement.dataset.action;
		formElement.remove();
	}
	// And what the user entered, if that action failed
	let valuesElement = document.getElementById("t-form-values");
	if (valuesElement) {
		$page.formValues = JSON.parse(valuesElement.textContent ?? "");
		valuesElement.remove();
	}
	// The props for the page and every layout that renders fresh this time
	// (the server passes all of them the same merged data; this is the client
	// half). They're reactive, so a later navigation that reuses a layout can
	// point its `data` at the new page's values and let the layout follow
	// along -- see the reused-layout commit below
	let $props: Record<string, any> = $watch({ data });

	// We may have form data in $page.form, either from the hidden input
	// (above), or added via onformsubmit (below)
	$props.form = $page.form;

	// The root context: the page state, read in components as
	// `$context.$page`, and some special context for submitting Forms
	// client-side
	const $context = {
		$page,
		TorporBuildContext: { onformsubmit: formSubmit },
	};
	if (serverPage !== undefined && serverPageHtml !== undefined) {
		clientEndPoint = {
			...clientEndPoint,
			component: serverPage.serverPageComponent(serverPageHtml, $context, serverPageTitle),
		};
	}

	// The layout stack is assigned at commit time (inside `render`) so an
	// in-flight navigation the user supersedes can't disturb the stack the
	// newest navigation is reading
	let layoutStack = newLayoutStack;

	// If there are layouts, work our way upwards, pushing each component into
	// the default slot of its parent
	// TODO: There's probably a nicer way to do this with reducers or something
	let component = clientEndPoint.component as Component;
	let slots: Record<string, SlotRender> | undefined = undefined;
	// The slot function that refills a reused layout's slot
	let refill: SlotRender | undefined = undefined;
	// The index of the innermost layout that can actually be reused. It must
	// be on the same path (loadData marked it) *and* its slot region must still
	// be live: a released region has no `startNode`, and one whose window was
	// left pointing at a removed node has a detached `startNode`. A reactive
	// update inside the layout — e.g. an @if branch around the <slot> being
	// cleared — can cascade through `clearRegion` and release the slot region;
	// a post-hydration re-render can remove the node it starts at. Reusing
	// either throws on `slotRegion.startNode!.parentNode`, so treat such
	// layouts as new instead: keep the nearest live ancestor layout, or fully
	// re-render the chain below. (The commit checks again after writing
	// `$page`, which the layout may react to.)
	let reusedIndex = -1;
	for (let i = layoutStack.length - 1; i >= 0; i--) {
		const stackLayout = layoutStack[i];
		if (stackLayout.reuse && stackLayout.slotRegion?.startNode?.parentNode != null) {
			reusedIndex = i;
			break;
		}
	}
	let reused = reusedIndex !== -1;
	if (handler.layouts) {
		let slotFunctions: SlotRender[] = [];
		// The last slot function will render the client component
		slotFunctions[handler.layouts.length] = function clientComponent(
			_,
			slotContext,
			parent,
			anchor,
		) {
			let i = layoutStack.length - 1;
			// Keep the context the innermost layout passed to its slot, for a
			// later refill that reuses that layout
			layoutStack[i].context = slotContext;
			// Keep the slot's anchor too, so the refill can insert the new page
			// at the slot's position (see the reused branch of the render below)
			layoutStack[i].slotAnchor = anchor;
			layoutStack[i].slotRegion = fillLayoutSlot(
				clientEndPoint.component!,
				slotFunctions[i + 1],
				parent,
				anchor,
				$props,
				slotContext,
			);
		};

		// Each earlier slot function will render a layout
		for (let i = handler.layouts.length - 1; i >= 0; i--) {
			const layoutEndPoint: PageEndPoint | undefined = (await handler.layouts[i].endPoint())
				?.default;
			if (layoutEndPoint?.component) {
				if (i === reusedIndex) {
					// Reuse this layout — clear and refill its slot (done in
					// the try block below so a failure doesn't leave the slot
					// half-cleared). The rest of the chain is still built, for
					// the full re-render if the slot dies at commit time
					refill = slotFunctions[i + 1];
				}
				if (i === 0) {
					component = layoutEndPoint.component as Component;
					slots = { _: slotFunctions[i + 1] };
				} else {
					slotFunctions[i] = function layoutComponent(_, slotContext, parent, anchor) {
						// This slot belongs to layout i-1: keep the context it
						// passed down so a later refill can replay it
						layoutStack[i - 1].context = slotContext;
						// Keep the slot's anchor (the comment at the slot's
						// position in the layout), so the refill can insert the
						// new page before it rather than after the layout's
						// other children
						layoutStack[i - 1].slotAnchor = anchor;
						// Remember this layout's props, so a later navigation
						// that reuses it can point its data at the new page's
						// (see the reused branch of the render below)
						layoutStack[i].props = $props;
						layoutStack[i - 1].slotRegion = fillLayoutSlot(
							layoutEndPoint.component!,
							slotFunctions[i + 1],
							parent,
							anchor,
							$props,
							slotContext,
						);
					};
				}
			}
		}
	}

	// A newer navigation may have started while a layout module was imported
	if (isSuperseded(id, signal)) return SUPERSEDED;

	// A definite alias, so that the render closure's type checks hold
	let app: HTMLElement = parent;
	// Write the new page's state to `$page`, as one update
	const commitPage = () => {
		$page.url = url;
		$page.status = pageStatus;
		$page.error = pageError;
		$page.meta = pageMeta;
		$page.search = pageSearch;
	};
	// Whether a reused layout's slot region can still be filled
	const liveSlot = (index: number) => {
		const slotRegion = layoutStack[index].slotRegion;
		return slotRegion?.startNode?.parentNode != null;
	};
	// Render the whole layout chain (or just the page) from scratch
	const renderAll = () => {
		// The root layout is being created now: remember its props, so a
		// later navigation that reuses it can update them (the deeper
		// layouts record theirs in the slot functions above)
		if (layoutStack.length > 0) {
			layoutStack[0].props = $props;
		}
		if (withHydration) {
			$batch(commitPage);
			hydrate(app, component, $props, slots, $context);
		} else {
			// The layout chain changed (or there was no previous layout to
			// reuse): tear down the previous UI entirely — disposing its
			// region tree and clearing `#app` — so `mount` starts fresh.
			// Without this, `mount` throws because `#app` still holds the
			// previous render's children, and it would reuse a stale root
			// region. `$page` changes once the old page is gone, so it never
			// re-renders against the new page's url
			unmount(app);
			$batch(commitPage);
			mount(app, component, $props, slots, $context);
		}
	};
	// The DOM update, wrapped by the view transitions API when navigating
	// (but not on the initial hydration)
	const render = () => {
		// The view-transition callback runs after a tick, so a newer navigation
		// can have claimed the page in the meantime
		if (isSuperseded(id, signal)) return;

		// Commit the layout stack, `$page` and the DOM together: no newer
		// navigation can interleave with this synchronous section, and an
		// older one never gets here (its superseded check failed above).
		client.layoutStack = layoutStack;
		if ($page.navigating === navigation) {
			$page.navigating = null;
		}

		try {
			// The layout to reuse may have died after we planned to reuse it (a
			// layout update ran while an endpoint was being imported)
			if (reused && !liveSlot(reusedIndex)) {
				reused = false;
			}
			if (reused) {
				// The layout is being reused — clear the old slot content, then
				// call the slot function directly to fill it with the new page.
				// We must not go through `mount` here: the slot's container still
				// holds the layout's own children (e.g. a header), which `mount`
				// refuses to mount into. Both the clear and the fill are inside
				// the try so that a failure doesn't leave the slot half-cleared.
				const slotRegion = layoutStack[reusedIndex].slotRegion!;
				// Insert the next page at the slot's position: the anchor the
				// layout's `<slot />` rendered with (the comment at the slot's
				// place, after its content). Refilling with no anchor would
				// append to the slot's parent, so a slot that sits between the
				// layout's own siblings (header, slot, footer) would get the
				// page after them (header, footer, page)
				const slotAnchor = layoutStack[reusedIndex].slotAnchor;
				const anchor = slotAnchor?.parentNode != null ? slotAnchor : null;
				const slotParent = (anchor?.parentNode ?? slotRegion.startNode!.parentNode) as HTMLElement;
				clearLayoutSlot(slotRegion);
				$batch(() => {
					// The old page is gone, so the layouts that stay mounted
					// can follow the new page's url without it re-rendering
					commitPage();
					if (!errorRender) {
						// Point the layouts that stay mounted at the new page's
						// data, so a layout branching on page data (a header
						// that comes and goes, say) follows navigation. The
						// server re-renders its layouts with fresh data for
						// every request; without this the client's reused
						// layout would keep the first page's data forever. An
						// error page rendering over the live shell leaves them
						// on the last good page's data (see `errorRender`
						// above).
						//
						// This comes after the old page is cleared: the page
						// shares its layout's props, so changing them while
						// it's mounted would re-run its effects against the new
						// page's data (which may not have the shape it reads)
						// and throw
						for (let i = 0; i <= reusedIndex; i++) {
							const layoutProps = layoutStack[i].props;
							if (layoutProps) {
								layoutProps.data = data;
								layoutProps.form = $page.form;
							}
						}
					}
				});
				if (liveSlot(reusedIndex)) {
					// The layout itself isn't re-run, so replay the context it
					// passed to its slot (kept with the stack entry); otherwise
					// its `$context` additions would be missing from the new
					// page
					app = slotParent;
					refill!(undefined, layoutStack[reusedIndex].context ?? $context, app, anchor);
				} else {
					// The layout reacted to the new `$page` by releasing its
					// slot (e.g. an @if around the <slot>): render the whole
					// chain instead
					reused = false;
					renderAll();
				}
			} else {
				renderAll();
			}
		} catch (error) {
			// TODO: Show a proper Error component
			app.innerHTML = '<span style="color: red">Script syntax error</span><p>' + error + "</p>";
			console.log(error);
		}

		if (!withHydration) {
			// The navigation is committing: prefetches were for links that led
			// here, so drop them. (Do this here, not when scheduling a view
			// transition, so a superseded navigation doesn't clear the newer
			// one's prefetches.)
			client.prefetchedData = {};

			// Scroll back to the top when moving to a different page; keep the
			// scroll position for same-page navigations (query changes,
			// re-renders after form actions)
			const current = stripPagePrefix(new URL(document.location.href))?.url.pathname;
			if (current !== path) {
				window.scrollTo(0, 0);
			}
		}

		runAfterNavigate(navigation);
	};

	if (
		!withHydration &&
		client.viewTransitions &&
		typeof document.startViewTransition === "function"
	) {
		document.startViewTransition(render);
	} else {
		render();
	}

	return { type: "rendered" };
}
