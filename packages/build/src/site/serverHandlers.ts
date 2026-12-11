import { type ServerComponent, type ServerSlotRender } from "@torpor/view/ssr";
import {
	DATA_REUSE_HEADER,
	DATA_REQUEST_HEADER,
	FORM_ACTION_HEADER,
	QUERIES_HEADER,
	QUERY_BATCH_HEADER,
	QUERY_BATCH_PATH,
	REFRESH_HEADER,
	REFRESHED_HEADER,
} from "../dataRequest.ts";
import { type DeferredMeta, jsonForScript, splitDeferred } from "../deferred.ts";
import formDataToRecord from "../form/formDataToRecord.ts";
import badRequest from "../response/badRequest.ts";
import forbidden from "../response/forbidden.ts";
import notFound from "../response/notFound.ts";
import ok from "../response/ok.ts";
import { readResponseBody } from "../response/read.ts";
import ServerEvent from "../server/ServerEvent.ts";
import runHooks from "../server/runHooks.ts";
import type MiddlewareFunction from "../server/types/MiddlewareFunction";
import type PageEndPoint from "../types/PageEndPoint.ts";
import type { HeadElement } from "../types/PageEndPoint.ts";
import type PageLoadEvent from "../types/PageLoadEvent.ts";
import type LayoutServerEndPoint from "../types/LayoutServerEndPoint.ts";
import type PageServerEndPoint from "../types/PageServerEndPoint.ts";
import type RouteLayoutHandler from "../types/RouteLayoutHandler.ts";
import type RouteHandler from "../types/RouteHandler.ts";
import type ServerRequest from "../types/ServerRequest.ts";
import {
	ERROR_ROUTE,
	HOOK_ROUTE,
	HOOK_SERVER_ROUTE,
	LAYOUT_ROUTE,
	LAYOUT_SERVER_ROUTE,
	PAGE_ROUTE,
	PAGE_SERVER_ROUTE,
	SERVER_ROUTE,
} from "../types/RouteType";
import type ServerEndPoint from "../types/ServerEndPoint.ts";
import type ModulePreloads from "../types/ModulePreloads.ts";
import type ServerHook from "../types/ServerHook.ts";
import type ServerLoadEvent from "../types/ServerLoadEvent.ts";
import searchParamsToRecord from "../utils/searchParamsToRecord.ts";
import parseErrorStatus from "../utils/parseErrorStatus.ts";
import validateSearch from "../validation/search.ts";
import validate from "../validation/validate.ts";
import ValidationError from "../validation/ValidationError.ts";
import {
	endpointSchema,
	validateEndpointParams,
	validationErrorResponse,
} from "../validation/endpoint.ts";
import { findMissingSlotLayout, warnMissingSlotContent } from "./layoutSlots.ts";
import { rewriteBaseInHtml, stripBaseFromUrl } from "./basePath.ts";
import {
	type CspHashes,
	type CspSettings,
	addNonce,
	createNonce,
	cspHeaderName,
	cspPolicy,
	hashNonces,
} from "./csp.ts";
import {
	LOCALE_COOKIE,
	type LocaleSettings,
	localePrefix,
	localeUrl,
	localizePath,
	preferredLocale,
	splitLocale,
	textDirection,
} from "./locale.ts";
import findErrorRoute from "./findErrorRoute.ts";
import mergeHead from "./mergeHead.ts";
import pageOf from "./requestPage.ts";
import { etagOf, finishCaching } from "./responseCaching.ts";
import {
	type RequestLocale,
	requestBase,
	requestCsp,
	setRequestCsp,
	requestLocale,
	requestPreloads,
	setRequestBase,
	setRequestLocale,
	setRequestPreloads,
} from "./requestBase.ts";
import type Router from "./Router.ts";

/**
 * The site's request handler, as created by `createServerLoad`.
 */
export type ServerLoad = (ev: ServerEvent, template?: string) => Promise<Response>;

/** Whether the site is running under `tb --dev` (set by `createServerLoad`). */
let devMode = false;

/** Route paths already reminded about embedded-data caching, so it warns once. */
const warnedEmbedRoutes = new Set<string>();

/**
 * Dev-only reminder for a page that embeds its server data in the HTML (so a
 * shared cache could serve one user's data to another) without an explicit
 * `Cache-Control`. Setting any `Cache-Control` — `private`/`no-store` for
 * user-specific data, `public` for pages that are safe to share — silences it.
 * Warns once per route path.
 */
function warnUncachedEmbeddedData(ev: ServerEvent, path: string): void {
	if (!devMode || warnedEmbedRoutes.has(path)) return;
	// Only an explicitly-set response header counts; header names are
	// case-insensitive, so scan rather than a single map lookup
	for (const name of ev.headers.headers.keys()) {
		if (name.toLowerCase() === "cache-control") return;
	}
	warnedEmbedRoutes.add(path);
	console.warn(
		`[torpor] The page at "${path}" embeds its server load data in the HTML but sets no ` +
			`Cache-Control, so a shared cache could serve one user's data to another. Set it on ` +
			`the response from a load or hook — "private, no-cache" (or "no-store") for ` +
			`user-specific data, or "public" if the page is safe to share.`,
	);
}

/**
 * Creates the site's request handler for the given router. This is kept
 * separate from serverEntry, which imports the virtual
 * `@torpor/build/manifest` module (it only exists when a site runs or
 * builds), so that tests can exercise the handlers with their own routes.
 *
 * @param router The router, built from the site's routes
 * @param basePath The site's base path, stripped from incoming URLs before
 *   routing (see basePath.ts)
 * @param middleware Global middleware (from `site.middleware`), run for
 *   every request before routing -- including requests that won't match a
 *   route
 * @returns The request handler, which takes the site template
 */
export function createServerLoad(
	router: Router,
	basePath = "",
	middleware: MiddlewareFunction[] = [],
	dev = false,
	// The client chunks each page needs, from the build (see clientPreloads)
	preloads?: ModulePreloads,
	options: {
		/** The site's locales (`site.i18n`), normalized */
		i18n?: LocaleSettings;
		/** The site's origin (`site.origin`) */
		origin?: string;
		/** The site's Content Security Policy (`site.csp`), normalized */
		csp?: CspSettings;
	} = {},
): ServerLoad {
	const { i18n, origin, csp } = options;
	// The base path is carried by this handler's closure (and tagged onto each
	// request for response finalization), not module state: several sites
	// with different bases can share one process
	devMode = dev;

	/**
	 * Finalizes the response of a load or action. Successful responses and
	 * redirects pass through; an error response gets the site's error page
	 * rendered at the requested url, with the error's status code -- the
	 * address bar keeps the url the user asked for, so a transient failure
	 * (a random db hiccup, say) can be refreshed, and a typo in the path can
	 * be seen and fixed.
	 */
	async function handleResponse(
		ev: ServerEvent,
		url: URL,
		template: string | undefined,
		response: Response,
		fromForm = false,
	): Promise<Response> {
		// Success codes and redirect codes are acceptable
		if (response.status >= 200 && response.status <= 399) {
			return response;
		}

		// 4xx error codes are acceptable from form actions
		if (fromForm && response.status >= 400 && response.status <= 499) {
			return response;
		}

		// Read a clone, not the response itself: when the error page can't
		// render (e.g. its own load redirects), the original response is
		// returned below and its body must still be readable
		let message = await response.clone().text();
		if (response.headers.get("Content-Type")?.includes("application/json")) {
			try {
				const data = JSON.parse(message);
				message = data.message ?? message;
			} catch {
				// Not actually json, so show the raw body
			}
		}
		const rendered = await renderErrorPage(ev, url, template, router, response.status, message);
		// No error page (or rendering it failed), so the response is passed
		// through as-is
		return rendered ?? response;
	}

	const handle = async (ev: ServerEvent, template?: string): Promise<Response> => {
		// Tag the request with this site's base, so response finalization
		// (`ServerEvent.addHeaders`) adds the right prefix even when another
		// site's handler exists in the same process
		setRequestBase(ev, basePath);
		setRequestPreloads(ev, preloads);

		// The base is stripped before routing, so that everything below (route
		// matching, params, user code reading `event.url`) is base-free.
		// Requests that don't carry the base aren't ours
		const url = stripBaseFromUrl(ev.url, basePath);
		if (!url) {
			// Like any other error, the error page is rendered at the
			// requested url rather than redirecting into the site
			pageOf(ev).url = ev.url;
			const response = await renderErrorPage(ev, ev.url, template, router, 404, "Not found");
			return response ?? notFound();
		}
		// The locale is stripped too (it was read into `ev.locale` before the
		// middleware ran), so routing and user code are locale-free
		if (i18n) {
			url.pathname = splitLocale(url.pathname, i18n).pathname;
		}
		const path = url.pathname;
		const query = url.searchParams;

		// Loads the server data of the page a client action asked to refresh
		// (see `REFRESH_HEADER`), as a data request for it would
		const refresh = async (refreshPath: string): Promise<Response | undefined> => {
			const pageUrl = new URL(refreshPath, url);
			if (pageUrl.origin !== url.origin) return;
			const pageRoute = router.match(pageUrl.pathname, pageUrl.searchParams);
			if (!pageRoute) return;
			return await loadPageData(
				ev,
				pageUrl,
				pageRoute.handler,
				pageRoute.params ?? {},
				reusedLayoutPaths(ev),
			);
		};
		// Runs the `get` handler of a query a client call asked to refresh (see
		// `QUERIES_HEADER`), as a request for it would: with the folder hooks
		// and route middleware of its route, so their guards still apply
		const runQuery = async (key: string, batch?: BatchGet): Promise<Response | undefined> => {
			const queryUrl = new URL(key, url);
			if (queryUrl.origin !== url.origin) return;
			const match = router.match(queryUrl.pathname, queryUrl.searchParams);
			if (match?.handler.type !== SERVER_ROUTE) return;
			const queryHandler = match.handler;
			const queryParams = match.params ?? {};
			const endPoint = queryHandler.serverEndPoint
				? (await resolveServerModule(queryHandler))?.default
				: (await resolveModule(queryHandler))?.default;
			const { response, error } = await runHooks(
				[
					{
						hooks: await loadServerHooks(queryHandler),
						arg: buildServerParams(ev, queryUrl, queryParams),
					},
					{ hooks: Array.isArray(endPoint?.middleware) ? endPoint.middleware : [], arg: ev },
				],
				async () => await loadData(ev, queryUrl, queryHandler, "get", queryParams, batch),
				{ event: ev },
			);
			if (error) throw error;
			return response;
		};
		const refreshers: Refreshers = { page: refresh, query: runQuery };

		// A batch of client queries (`query` with `batch: true`), run together
		if (
			ev.request.method === "POST" &&
			path === QUERY_BATCH_PATH &&
			ev.request.headers.has(QUERY_BATCH_HEADER)
		) {
			return await runQueryBatch(ev, runQuery);
		}

		// A HEAD request is routed like a GET, so it gets the same status and
		// headers; `load` drops the body
		const method = ev.request.method === "HEAD" ? "GET" : ev.request.method;

		// A client data request: one GET to `<page url>/~server` returns the
		// server data for the page and all of its layouts, with hooks running
		// once against the page url. It doesn't need a registered `~server`
		// route (a page may have no `+page.server.ts` but still have layouts
		// with server loads)
		if (
			method === "GET" &&
			ev.request.headers.has(DATA_REQUEST_HEADER) &&
			path.endsWith("/~server")
		) {
			const pagePath = path.slice(0, -"/~server".length) || "/";
			const pageUrl = new URL(pagePath + url.search, url);
			const pageRoute = router.match(pagePath, query);
			if (pageRoute) {
				pageOf(ev).url = pageUrl;
				return await loadPageData(
					ev,
					pageUrl,
					pageRoute.handler,
					pageRoute.params ?? {},
					reusedLayoutPaths(ev),
				);
			}
		}

		//console.log(`handling ${ev.request.method} for '${path}'${query.size ? ` with ${query}` : ""}`);

		// Update the page state before routing, so that a request that doesn't match
		// any route (and gets the error page) still sees this url
		const page = pageOf(ev);
		page.url = url;
		page.locale = ev.locale;
		if (path.endsWith("/_error")) {
			page.status = parseErrorStatus(query.get("status"));
			page.error = { message: query.get("message") ?? "" };
		} else {
			page.status = 200;
			page.error = { message: "" };
		}

		let route = router.match(path, query);
		if (!route) {
			// If the route wasn't found, the user may be posting a form to a
			// +page.server.ts route that doesn't have a corresponding +page.ts
			// route, which is allowed, so check for that as well
			if (ev.request.method === "POST" && !path.endsWith("/~server")) {
				const serverPath =
					(path.endsWith("/") ? path.substring(0, path.length - 1) : path) + "/~server";
				route = router.match(serverPath, query);
			}
		}
		if (!route) {
			return handleResponse(ev, url, template, notFound());
		}
		const handler = route.handler;
		const params = route.params || {};
		// Route middleware, declared on the route's server endpoint
		// (+page.server.ts / +server.ts). Runs after the global middleware and
		// the folder hooks, so a guard can see what the hooks loaded (e.g. the
		// user, in `ev.appData`) and still skip data loading entirely
		const routeMiddleware: MiddlewareFunction[] = [];
		const endPointModule = handler.serverEndPoint
			? (await resolveServerModule(handler))?.default
			: handler.type === PAGE_SERVER_ROUTE || handler.type === SERVER_ROUTE
				? (await resolveModule(handler))?.default
				: undefined;
		if (Array.isArray(endPointModule?.middleware)) {
			routeMiddleware.push(...endPointModule.middleware);
		}

		// Folder hooks (_hook.server.ts), from the root down, then the route's
		// middleware, run around the handler: enter hooks in order (a Response
		// short-circuits the request), exit hooks in reverse. Hooks see the
		// request's raw params and inputs; the handler validates them after
		const serverHooks = await loadServerHooks(handler);
		const { response: routeResponse, error } = await runHooks(
			[
				{ hooks: serverHooks, arg: buildServerParams(ev, url, params) },
				{ hooks: routeMiddleware, arg: ev },
			],
			async () => {
				switch (handler.type) {
					case PAGE_ROUTE:
					case LAYOUT_ROUTE: {
						// It's a /+page.ts or /_layout.ts endpoint
						if (method === "GET") {
							return handleResponse(
								ev,
								url,
								template,
								await loadView(ev, url, handler, params, template),
							);
						} else if (ev.request.method === "POST") {
							// The server end point comes from the sibling /+page.server.ts, if applicable
							const serverEndPoint: PageServerEndPoint | undefined =
								handler.serverEndPoint && (await resolveServerModule(handler)).default;
							return handleResponse(
								ev,
								url,
								template,
								await runAction(
									ev,
									url,
									handler,
									serverEndPoint,
									params,
									query,
									template,
									refreshers,
								),
								true,
							);
						}
						break;
					}
					case PAGE_SERVER_ROUTE:
					case LAYOUT_SERVER_ROUTE: {
						// It's a /+page.server.ts or /_layout.server.ts endpoint
						if (method === "GET") {
							return await loadData(ev, url, handler, "load", params);
						} else if (ev.request.method === "POST") {
							const serverEndPoint: PageServerEndPoint | undefined = (await resolveModule(handler))
								.default;
							return handleResponse(
								ev,
								url,
								template,
								await runAction(
									ev,
									url,
									handler,
									serverEndPoint,
									params,
									query,
									template,
									refreshers,
								),
								true,
							);
						}
						break;
					}
					case SERVER_ROUTE: {
						// It's a /+server.ts endpoint
						let functionName = ev.request.method.toLowerCase().replace("delete", "del");
						// An endpoint without its own head handler answers HEAD
						// with get, minus the body
						if (functionName === "head" && typeof endPointModule?.head !== "function") {
							functionName = "get";
						}
						const result = await loadData(ev, url, handler, functionName, params);
						// A client command can ask for the queries it changed to
						// come back with its result
						if (method !== "GET" && ev.request.headers.has(QUERIES_HEADER)) {
							return (await withRefreshes(ev, result, refreshers, true)) ?? result;
						}
						return result;
					}
					case HOOK_ROUTE:
					case HOOK_SERVER_ROUTE: {
						break;
					}
					case ERROR_ROUTE: {
						// A direct request for the error page (e.g. a bookmark of
						// the url it used to be redirected to, or the prerender
						// writing 404.html). It responds with the requested status
						// rather than 200
						return await loadView(ev, url, handler, params, template, page.status);
					}
				}
				return undefined;
			},
			{ event: ev },
		);
		if (error) {
			throw error;
		}

		return routeResponse ?? notFound();
	};

	/** Whether a (locale-free) path is a page, whose links get the locale. */
	function isPage(pathname: string): boolean {
		const match = router.match(pathname, new URLSearchParams());
		return match !== undefined && match.handler.type !== SERVER_ROUTE;
	}

	/**
	 * Reads the request's locale from its url, into `ev.locale`, and returns
	 * the redirect for a url that isn't in its canonical form: the default
	 * locale's prefix when it doesn't have one (`/en/about` to `/about`), a
	 * missing prefix when every locale has one, and a visitor landing on the
	 * root with a preferred locale (when detecting).
	 */
	function resolveLocale(ev: ServerEvent, i18n: LocaleSettings): Response | undefined {
		const url = stripBaseFromUrl(ev.url, basePath);
		if (!url) return undefined;
		const split = splitLocale(url.pathname, i18n);
		const locale = split.locale ?? i18n.defaultLocale;
		ev.locale = locale;
		setRequestLocale(ev, {
			locale,
			i18n,
			origin,
			localize: (path) => localizePath(path, locale, i18n, isPage),
		});

		// Remember the locale the visitor chose (a url with a locale in it),
		// for the next time they land on the root
		if (
			i18n.detect &&
			split.locale !== undefined &&
			ev.cookies.get(LOCALE_COOKIE) !== split.locale
		) {
			ev.cookies.set(LOCALE_COOKIE, split.locale, {
				path: basePath || "/",
				maxAge: 60 * 60 * 24 * 365,
				sameSite: "lax",
			});
		}

		// Only page loads are redirected, not form posts or data requests
		const method = ev.request.method;
		if ((method !== "GET" && method !== "HEAD") || ev.request.headers.has(DATA_REQUEST_HEADER)) {
			return undefined;
		}
		const redirect = (status: number, location: string) =>
			new Response(null, { status, headers: { Location: location } });
		if (split.locale === i18n.defaultLocale && localePrefix(locale, i18n) === "") {
			return redirect(308, split.pathname + url.search);
		}
		if (split.locale === undefined && isPage(split.pathname)) {
			const detecting = i18n.detect && (i18n.prefixDefaultLocale || split.pathname === "/");
			if (detecting) {
				ev.headers.set("Vary", "Accept-Language, Cookie");
			}
			const preferred = detecting
				? preferredLocale(
						ev.request.headers.get("Accept-Language"),
						ev.cookies.get(LOCALE_COOKIE),
						i18n,
					)
				: i18n.defaultLocale;
			if (i18n.prefixDefaultLocale || preferred !== i18n.defaultLocale) {
				return redirect(307, localeUrl(split.pathname, preferred) + url.search);
			}
		}
		return undefined;
	}

	return async function load(ev: ServerEvent, template?: string): Promise<Response> {
		// Not in dev, where Vite adds styles from scripts (for hot reloading)
		if (csp && !devMode) {
			const nonce = createNonce();
			setRequestCsp(ev, { settings: csp, nonce });
			pageOf(ev).nonce = nonce;
		}
		if (i18n) {
			const redirect = resolveLocale(ev, i18n);
			if (redirect) return redirect;
		}

		// Global middleware, from `site.middleware`: runs for every request
		// before routing, including ones that won't match a route
		// (maintenance mode, legacy url redirects, etc)
		const { response, error } = await runHooks(
			[{ hooks: middleware, arg: ev }],
			async () => {
				return await handle(ev, template);
			},
			{
				event: ev,
				onError: async (ev, error) => {
					// A thrown exception (a load or component crashing, say) gets the
					// error page rendered at the requested url, like an error response
					// would -- unless the request was for an api endpoint (json in,
					// json out), or there is no error page, or rendering it failed, in
					// which case the error is rethrown for the server adapters
					try {
						const url = stripBaseFromUrl(ev.url, basePath) ?? ev.url;
						if (i18n) url.pathname = splitLocale(url.pathname, i18n).pathname;
						const match = router.match(url.pathname, url.searchParams);
						if (match?.handler.type !== SERVER_ROUTE) {
							pageOf(ev).url = url;
							const message = error instanceof Error ? error.message : String(error);
							return await renderErrorPage(ev, url, template, router, 500, message);
						}
					} catch {
						// Fall through to the rethrow
					}
					throw error;
				},
			},
		);
		if (error && !response) {
			throw error;
		}
		// handle() always returns a Response (notFound() on a fall-through)
		const finished = finishCaching(ev, response as Response, devMode);
		return ev.request.method === "HEAD" ? withoutBody(finished) : finished;
	};
}

/**
 * The head tags for the page's client files and component styles.
 *
 * - `<link rel="modulepreload">` for the client chunks the page needs: the
 *   client entry's, then each layout's from the root down, then the page's.
 *   Without them the browser only finds the page's chunks after the entry
 *   script (at the end of the HTML) has downloaded and run.
 * - `<link rel="stylesheet">` for the stylesheets those chunks import, which
 *   hold the components' scoped styles. The client loads the same files when
 *   it hydrates (through Vite's preload helper, which skips a stylesheet
 *   that's already linked), so linking them here means each component's
 *   styles arrive once -- the inline `<style>` copies the components rendered
 *   are left out for every style a linked stylesheet contains. Head
 *   stylesheets block rendering, so there's no flash of unstyled content.
 *
 * - The same for each `lazy` component the page rendered, which reports its
 *   source path in a `<!--t-lazy:...-->` comment, so its chunk is usually
 *   loaded by the time the page hydrates (rather than its server HTML
 *   waiting for it).
 *
 * In dev there's no build manifest: the inline styles stay, tagged with
 * their Vite module id, so the dev client adopts them instead of adding
 * another copy.
 *
 * @param styles The head content the components rendered (their styles)
 */
function pageAssets(
	ev: ServerEvent,
	handler: RouteHandler,
	styles: string,
	nonce: string | undefined,
): string {
	// The page's own styles get the nonce, not the rest of its head content
	// (which can come from page data)
	if (nonce) {
		styles = styles.replace(INLINE_STYLE_RE, (tag) => addNonce(tag, nonce));
	}
	const preloads = requestPreloads(ev);

	const lazySources = new Set<string>();
	styles = styles.replace(LAZY_RE, (_tag, source: string) => {
		lazySources.add(source);
		return "";
	});

	if (!preloads) {
		return devMode
			? styles.replace(INLINE_STYLE_RE, (tag, hash: string) =>
					tag.replace(`<style id='${hash}'`, `<style id='${hash}' data-vite-dev-id='${hash}.css'`),
				)
			: styles;
	}

	const routes = [...(handler.layouts ?? []).map((layout) => layout.path), handler.path];
	const scripts = new Set(preloads.entry);
	const stylesheets = new Set(preloads.styles.entry);
	for (const route of routes) {
		for (const file of preloads.routes[route] ?? []) scripts.add(file);
		for (const file of preloads.styles.routes[route] ?? []) stylesheets.add(file);
	}
	for (const source of lazySources) {
		for (const file of preloads.lazy?.[source] ?? []) scripts.add(file);
		for (const file of preloads.styles.lazy?.[source] ?? []) stylesheets.add(file);
	}

	const linked = new Set<string>();
	let links = "";
	for (const file of stylesheets) {
		links += `<link rel="stylesheet" href="${file}">`;
		for (const hash of preloads.styles.hashes[file] ?? []) linked.add(hash);
	}
	for (const file of scripts) {
		links += `<link rel="modulepreload" href="${file}">`;
	}
	if (nonce) links = addNonce(links, nonce);

	// A style no linked stylesheet contains (e.g. one from a component that
	// isn't in the client build) stays inline
	return (
		links + styles.replace(INLINE_STYLE_RE, (tag, hash: string) => (linked.has(hash) ? "" : tag))
	);
}

/** The source path a server `lazy` component reports in its head. */
const LAZY_RE = /<!--t-lazy:([^>]*?)-->/g;

/** A component's inline scoped style, as rendered by the server build. */
const INLINE_STYLE_RE = /<style id='([a-z0-9]+)'>[\s\S]*?<\/style>/g;

/**
 * The response to a HEAD request: the same status and headers, with the body
 * dropped (and cancelled, so a streamed body stops producing).
 */
function withoutBody(response: Response): Response {
	if (response.body === null) return response;
	void response.body.cancel().catch(() => {
		// Already closed or errored
	});
	return new Response(null, {
		status: response.status,
		statusText: response.statusText,
		headers: response.headers,
	});
}

/**
 * Resolves the route's endpoint module, caching the module on the handler so
 * warm requests don't pay for the loader. The loader promise itself is never
 * cached: a request that ends before it settles leaves it permanently
 * unsettled on workerd (promises can't resolve across requests), and every
 * later request for the route would fail on it. Two cold requests may each
 * call the loader; `import()` is module-cached, so that costs an extra
 * promise at most.
 */
async function resolveModule(handler: RouteHandler): Promise<any> {
	// In dev the loaders go through Vite's module runner, which re-imports a
	// module when its file is edited -- caching here would serve stale code
	// until restart, so dev resolves fresh on every request
	if (devMode) return await handler.endPoint();
	if (handler.resolvedModule === undefined) {
		handler.resolvedModule = await handler.endPoint();
	}
	return handler.resolvedModule;
}

/**
 * Resolves the route's sibling server endpoint module (`+page.server.ts`),
 * caching the module value like `resolveModule` does. The direct
 * `serverEndPoint()` calls (route middleware, page actions, data requests,
 * view loads) go through here so a warm route doesn't re-import per request.
 */
async function resolveServerModule(handler: RouteHandler): Promise<any> {
	if (!handler.serverEndPoint) return undefined;
	if (devMode) return await handler.serverEndPoint();
	if (handler.resolvedServerModule === undefined) {
		handler.resolvedServerModule = await handler.serverEndPoint();
	}
	return handler.resolvedServerModule;
}

/**
 * Resolves the route's folder hooks, caching the hook list on the handler as
 * a value (never the promise -- see `resolveModule`).
 */
/**
 * Loads a layout's server endpoint (_layout.server.ts), if it has one.
 * Layouts can't declare `middleware`: it would run for the pages below the
 * layout but not for the endpoints in the same folders, so a guard there
 * would leave those open. Rather than ignore it, this throws.
 */
async function loadLayoutServerEndPoint(
	layout: RouteLayoutHandler,
): Promise<LayoutServerEndPoint | undefined> {
	const endPoint: LayoutServerEndPoint | undefined =
		layout.serverEndPoint && (await layout.serverEndPoint())?.default;
	if (endPoint && "middleware" in endPoint && endPoint.middleware !== undefined) {
		throw new Error(
			`The layout server endpoint for "${layout.path}" declares \`middleware\`, which isn't ` +
				"supported on layouts: it wouldn't guard the API endpoints in its folder. " +
				"Move it into a _hook.server.ts in the same folder, which runs for every request below it.",
		);
	}
	return endPoint;
}

async function loadServerHooks(handler: RouteHandler): Promise<ServerHook[]> {
	if (!handler.serverHooks) return [];
	if (devMode) {
		return await Promise.all(handler.serverHooks.map(async (load) => (await load()).default));
	}
	if (handler.resolvedHooks === undefined) {
		handler.resolvedHooks = await Promise.all(
			handler.serverHooks.map(async (load) => (await load()).default),
		);
	}
	return handler.resolvedHooks;
}

/**
 * Renders the site's nearest error page for a url, with the given status
 * code and message, at the url itself. Returns undefined when the site has
 * no matching error route, or when rendering the error page failed -- the
 * caller passes the original response or error through instead.
 *
 * The error page runs through the normal view pipeline, so it is rendered
 * inside the layouts of its route (e.g. the root `/_error` gets the root
 * `_layout`).
 */
async function renderErrorPage(
	ev: ServerEvent,
	url: URL,
	template: string | undefined,
	router: Router,
	status: number,
	message: string,
): Promise<Response | undefined> {
	const errorPath = findErrorRoute(router, url.pathname);
	if (!errorPath) {
		return undefined;
	}
	// Matched (rather than picked off `router.routes`) so that the error
	// route's layouts, server endpoint and hooks get loaded
	const errorRoute = router.matchPath(errorPath, new URLSearchParams());
	if (!errorRoute) {
		return undefined;
	}

	const page = pageOf(ev);
	page.status = status;
	page.error = { message };

	try {
		// The error route's folder hooks run around its render, as they would
		// for any page (a root auth hook may load the user for the header)
		const serverHooks = await loadServerHooks(errorRoute.handler);
		const { response: hooked, error } = await runHooks(
			[{ hooks: serverHooks, arg: buildServerParams(ev, url, {}) }],
			() => loadView(ev, url, errorRoute.handler, {}, template, status),
		);
		if (error) {
			throw error;
		}
		const response = hooked as Response;
		// A load or layout of the error page can itself fail -- loadView
		// returns its response, which (unlike a rendered error page) won't
		// be html. The caller passes the original response through instead
		if (response.headers.get("Content-Type")?.includes("text/html")) {
			return response;
		}
		return undefined;
	} catch (error) {
		// The error page itself blew up; the caller's original response or
		// error is the better fallback
		console.log(error);
		return undefined;
	}
}

async function loadData(
	ev: ServerEvent,
	url: URL,
	handler: RouteHandler,
	functionName: string,
	params: Record<string, any>,
	batch?: BatchGet,
) {
	const mod = await resolveModule(handler);
	const serverEndPoint: ServerEndPoint | undefined = mod?.default;
	// `functionName` is computed from the request method, so the handlers are
	// accessed through a loose record
	const handlerFn = (
		serverEndPoint as unknown as Record<string, ServerRequest | undefined> | undefined
	)?.[functionName];
	if (!serverEndPoint || !handlerFn) {
		return notFound();
	}

	// Route params come from the URL, so a failed validation means the
	// resource doesn't exist. Only endpoints declaring a params schema pay
	// for validation
	const paramsSchema = endpointSchema(serverEndPoint, "params");
	if (paramsSchema) {
		try {
			params = (await validate(paramsSchema, params)) as Record<string, any>;
		} catch (error) {
			if (error instanceof ValidationError) return notFound();
			throw error;
		}
	}

	try {
		// If the endpoint declares a schema for this handler, validate its
		// input up front and reject with 422 if it fails. get/head/load
		// schemas validate the query string; other schemas validate the json
		// body. Endpoints without a schema skip straight to the handler
		const schema = endpointSchema(serverEndPoint, functionName);
		const values = schema
			? functionName === "get" || functionName === "head" || functionName === "load"
				? { query: await validate(schema, searchParamsToRecord(url.searchParams)) }
				: { json: await validate(schema, await ev.json()) }
			: {};

		const serverParams = buildServerParams(ev, url, params, values);

		// In a batch of queries, an endpoint with a `getBatch` handler answers
		// its queries together
		const getBatch = (serverEndPoint as { getBatch?: unknown }).getBatch;
		if (batch && functionName === "get" && typeof getBatch === "function") {
			return (await batch(getBatch as GetBatchHandler, serverParams)) || ok();
		}

		// If there was no response returned from the handler (such as errors
		// or a redirect), send an ok response
		return (await handlerFn(serverParams)) || ok();
	} catch (error) {
		const response = validationErrorResponse(error);
		if (response) return response;
		throw error;
	}
}

/**
 * Handles a client data request (see `DATA_REQUEST_HEADER`). Runs the folder
 * hooks once against the page url, then loads the server data for each layout
 * (root to leaf) and the page, returning `{ loads: [...] }` -- one entry per
 * layout plus the page, in the same order as `handler.layouts`. The client
 * runs its own load functions and merges the server entries in.
 *
 * A load that redirects or fails short-circuits the whole request, so the
 * client can fall back to a full page load (redirect) or render the error
 * page (failure), exactly as it would with a single page load.
 */
async function loadPageData(
	ev: ServerEvent,
	pageUrl: URL,
	handler: RouteHandler,
	params: Record<string, any>,
	reusedLayouts: Set<string>,
): Promise<Response> {
	const serverEndPoint: PageServerEndPoint | undefined =
		handler.serverEndPoint && (await resolveServerModule(handler))?.default;

	const serverHooks = await loadServerHooks(handler);
	// Route middleware, declared on the page's server endpoint
	const routeMiddleware = Array.isArray(serverEndPoint?.middleware)
		? serverEndPoint.middleware
		: [];

	// One entry per layout (root to leaf) followed by the page itself
	const loads: (Record<string, any> | null)[] = [];

	const { response, error } = await runHooks(
		[
			// Hooks run from the root down; a hook's enter can return a Response
			// to short-circuit the request (e.g. an auth redirect)
			{ hooks: serverHooks, arg: buildServerParams(ev, pageUrl, params) },
			// Then the route middleware, like it does for a normal request
			{ hooks: routeMiddleware, arg: ev },
		],
		async () => {
			// Validate params and the load query against the page's server
			// endpoint schemas, mirroring a normal page render. Params come
			// from the url, so a failed params validation means the resource
			// doesn't exist
			let query: unknown;
			if (serverEndPoint) {
				try {
					params = await validateEndpointParams(serverEndPoint, params);
				} catch (error) {
					if (error instanceof ValidationError) return notFound();
					throw error;
				}
				const loadSchema = endpointSchema(serverEndPoint, "load");
				if (loadSchema) {
					try {
						query = await validate(loadSchema, searchParamsToRecord(pageUrl.searchParams));
					} catch (error) {
						const response = validationErrorResponse(error);
						if (response) return response;
						throw error;
					}
				}
			}
			// The page's search schema is on its client endpoint (`+page.ts`)
			const clientEndPoint: PageEndPoint | undefined = (await resolveModule(handler))?.default;
			const searchResult = await validateSearch(clientEndPoint?.search, pageUrl.searchParams);
			if (!searchResult.ok) {
				return badRequest(searchResult.message);
			}
			const serverParams = buildServerParams(ev, pageUrl, params, {
				...(query ? { query } : {}),
				search: searchResult.search,
			});

			if (handler.render === "server" && clientEndPoint?.component) {
				return await serverPageResponse(
					ev,
					pageUrl,
					handler,
					params,
					serverParams,
					clientEndPoint,
					serverEndPoint,
					reusedLayouts,
				);
			}

			for (const layout of handler.layouts ?? []) {
				// A reused layout keeps its cached data on the client, so skip its
				// load (and any side effects) but keep the slot aligned
				// Loaded even when reused, so that a misplaced guard is reported
				const layoutServerEndPoint = await loadLayoutServerEndPoint(layout);
				if (reusedLayouts.has(layout.path)) {
					loads.push(null);
					continue;
				}
				const result = await loadRouteServerData(layoutServerEndPoint, serverParams);
				if (result instanceof Response) return result;
				loads.push(result);
			}

			const pageResult = await loadRouteServerData(serverEndPoint, serverParams);
			if (pageResult instanceof Response) return pageResult;
			loads.push(pageResult);

			return await serverDataResponse(loads);
		},
		{ event: ev },
	);
	if (error) {
		throw error;
	}
	return response as Response;
}

/**
 * The data request for a page rendered on the server only: the layouts' server
 * data (as for any page), and the page's HTML, which client navigation shows
 * in place of its component. The page is rendered with all of its data, so
 * every load runs, including those of layouts that are already on screen
 * (whose results aren't sent again).
 */
async function serverPageResponse(
	ev: ServerEvent,
	pageUrl: URL,
	handler: RouteHandler,
	params: Record<string, any>,
	serverParams: ServerLoadEvent,
	clientEndPoint: PageEndPoint,
	serverEndPoint: PageServerEndPoint | undefined,
	reusedLayouts: Set<string>,
): Promise<Response> {
	const data: Record<string, any> = {};
	const loads: (Record<string, any> | null)[] = [];
	for (const layout of handler.layouts ?? []) {
		const layoutEndPoint: PageEndPoint | undefined = (await layout.endPoint())?.default;
		const layoutServerEndPoint = await loadLayoutServerEndPoint(layout);
		const response = await loadClientAndServerData(
			pageUrl,
			params,
			serverParams,
			data,
			layoutEndPoint,
			layoutServerEndPoint,
			loads,
		);
		if (response?.ok === false) return response;
		if (reusedLayouts.has(layout.path)) loads[loads.length - 1] = null;
	}
	const response = await loadClientAndServerData(
		pageUrl,
		params,
		serverParams,
		data,
		clientEndPoint,
		serverEndPoint,
		loads,
	);
	if (response?.ok === false) return response;
	// The page's own data is only for its HTML
	loads[loads.length - 1] = null;

	const page = pageOf(ev);
	page.meta = clientEndPoint.meta;
	page.search = serverParams.search;
	const { body, head } = await (clientEndPoint.component as ServerComponent)(
		{ data },
		withIslands({ $page: page }),
	);

	// The page's head elements (its title, say), from its endpoint
	let headData = "";
	const headElements =
		typeof clientEndPoint.head === "function"
			? clientEndPoint.head({ url: pageUrl, params, data } as PageLoadEvent)
			: clientEndPoint.head;
	if (headElements) {
		headData = headElements.map((element: HeadElement) => markupOf(element)).join("");
	}

	const locale = requestLocale(ev);
	const html = rewriteBaseInHtml(
		islandModules(ev, withoutAwaitPayloads(body)),
		requestBase(ev),
		locale?.localize,
	);
	const assets = rewriteBaseInHtml(
		pageAssets(ev, handler, head, requestCsp(ev)?.nonce) + headData,
		requestBase(ev),
	);
	return await serverDataResponse(loads, {
		page: { html, head: assets, meta: clientEndPoint.meta ?? null },
	});
}

/** The root context of a page rendered on the server only, whose lazy components are islands. */
function withIslands(context: Record<PropertyKey, any> | undefined): Record<PropertyKey, any> {
	return Object.assign({}, context, { [ISLANDS]: true });
}

/**
 * A server page's HTML, in the markers that its layout's slot hydrates it with
 * (as an `@if` block's first branch, which `serverHtml` adopts).
 */
function serverPageBody(body: string): string {
	return `<![><!^0>${withoutAwaitPayloads(body)}<!]><!>`;
}

/**
 * Removes the values that `@await` boundaries send for hydrating their
 * content from a server page's HTML, which isn't hydrated (except in its
 * islands, which keep theirs).
 */
function withoutAwaitPayloads(html: string): string {
	return html
		.split(ISLAND_RE)
		.map((part) => (part.startsWith("<!--t-island:") ? part : part.replace(AWAIT_PAYLOAD_RE, "")))
		.join("");
}

/** An island, which islands don't nest in. */
const ISLAND_RE = /(<!--t-island:[\s\S]*?<!--\/t-island-->)/;

/** The values an `@await` boundary sends for hydration (see view's `runServerAwait`). */
const AWAIT_PAYLOAD_RE = /<!--t-await:[\s\S]*?-->/g;

/**
 * Points each island at its client module: its chunk from the build, or its
 * source file in dev.
 */
function islandModules(ev: ServerEvent, html: string): string {
	const preloads = requestPreloads(ev);
	const base = requestBase(ev);
	return html.replace(ISLAND_MODULE_RE, (start, json: string) => {
		const source = JSON.parse(json) as string;
		const file = preloads ? preloads.lazy?.[source]?.[0] : `/${source}`;
		if (file === undefined) return start;
		const module = JSON.stringify(base + file)
			.replaceAll("<", "\\u003C")
			.replaceAll(">", "\\u003E");
		return `<!--t-island:{"module":${module}`;
	});
}

/** The start of an island's tag, with its source path (from the server's `lazy`). */
const ISLAND_MODULE_RE = /<!--t-island:\{"module":("(?:[^"\\]|\\.)*")/g;

/** Set in a server page's root context, which makes its `lazy` components islands */
const ISLANDS = Symbol.for("torp.Islands");

type LoadDeferredEntry = {
	id: string;
	meta: DeferredMeta;
	promise: PromiseLike<unknown>;
};

/**
 * Splits each route's server data into critical values and deferred entries,
 * assigning ids in response order. Both the streaming data response and the
 * SSR-embedded payload use this so their ids/paths line up.
 */
function splitLoads(loads: (Record<string, any> | null)[]): {
	criticalLoads: (Record<string, any> | null)[];
	entries: LoadDeferredEntry[];
} {
	const entries: LoadDeferredEntry[] = [];
	const criticalLoads = loads.map((load, index) => {
		if (load === null) return null;
		const { critical, entries: splitEntries } = splitDeferred(load);
		for (const entry of splitEntries) {
			const id = `d${entries.length}`;
			entries.push({
				id,
				meta: { id, index, path: entry.path },
				promise: entry.promise,
			});
		}
		return critical as Record<string, any>;
	});
	return { criticalLoads, entries };
}

/**
 * Serializes a data request's loads. Critical (non-promise) values go in the
 * first frame as one JSON object per route; promise-valued properties are
 * announced in the same frame and then streamed as NDJSON frames, so a
 * navigation can mount as soon as the critical data arrives.
 */
async function serverDataResponse(
	loads: (Record<string, any> | null)[],
	// More to send with the critical loads (e.g. a server page's HTML)
	extra: Record<string, unknown> = {},
): Promise<Response> {
	const { criticalLoads, entries } = splitLoads(loads);

	// The payload depends on these request headers as well as the url (the
	// same url without them is the page's plain server endpoint)
	const vary = `${DATA_REQUEST_HEADER}, ${DATA_REUSE_HEADER}`;

	if (entries.length === 0) {
		const body = JSON.stringify({ loads: criticalLoads, ...extra });
		return new Response(body, {
			headers: {
				"Content-Type": "application/json",
				// From the content, so the loads always run but an unchanged
				// payload isn't sent again (the browser revalidates with it)
				ETag: await etagOf(body),
				Vary: vary,
			},
		});
	}

	const first = {
		...extra,
		type: "data",
		loads: criticalLoads,
		deferred: entries.map((entry) => entry.meta),
	};
	const encoder = new TextEncoder();
	let cancelled = false;
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			const write = (frame: object) => {
				if (cancelled) return;
				try {
					controller.enqueue(encoder.encode(JSON.stringify(frame) + "\n"));
				} catch {
					// The client went away; the promise handlers below finish
					// without anything left to write to
				}
			};
			write(first);
			void Promise.all(
				entries.map(async (entry) => {
					try {
						write({ type: "value", id: entry.id, value: await entry.promise });
					} catch (error) {
						write({ type: "error", id: entry.id, message: errorMessage(error) });
					}
				}),
			).finally(() => {
				if (cancelled) return;
				try {
					controller.close();
				} catch {
					// Already closed by an aborted stream
				}
			});
		},
		cancel() {
			cancelled = true;
		},
	});
	return new Response(stream, {
		headers: { "Content-Type": "application/x-ndjson", Vary: vary },
	});
}

function errorMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/**
 * Runs a single route's server load (if any) as part of a data request.
 * Returns the loaded data, `null` when the route has no load, or the raw
 * Response when the load redirected or failed.
 */
async function loadRouteServerData(
	serverEndPoint: PageServerEndPoint | undefined,
	serverParams: ServerLoadEvent,
): Promise<Record<string, any> | null | Response> {
	if (!serverEndPoint?.load) return null;
	const response = await serverEndPoint.load(serverParams);
	if (!response) return null;
	if (!response.ok) return response;
	return (await readResponseBody(response)) ?? null;
}

async function loadView(
	ev: ServerEvent,
	url: URL,
	handler: RouteHandler,
	params: Record<string, any>,
	template: string | undefined,
	// The status to respond with: a form action's result status, or an
	// error page's status (404, 500, ...). Defaults to 200
	status?: number,
	form?: Record<string, string | number>,
	fromForm?: boolean,
) {
	// There must be a client endpoint with a component
	const clientEndPoint: PageEndPoint | undefined = (await resolveModule(handler)).default;
	if (!clientEndPoint?.component) {
		return notFound();
	}

	// The page's static meta for layouts (`$page.meta`), replaced with each
	// rendered page -- including error pages and form action re-renders, which
	// go through here too
	pageOf(ev).meta = clientEndPoint.meta;

	// Consume the flash message when a page is rendered (but not for API
	// requests), so that the following page -- and only that page -- can show
	// it. For a form action that re-renders instead of redirecting, the
	// message is set and read within this request
	pageOf(ev).flash = ev.flash.get();

	// The template comes from site.html, which endpoints-only sites don't have
	if (!template) {
		throw new Error(
			"Page routes require a src/site.html file, which was not found; add it, or remove page/layout routes to serve endpoints only",
		);
	}

	// There may be a server endpoint
	const serverEndPoint: PageServerEndPoint | undefined =
		handler.serverEndPoint && (await resolveServerModule(handler))?.default;

	// Validate the route params and the load query against the server
	// endpoint's schemas, if it declares any. Params come from the URL, so a
	// failed validation means the resource doesn't exist; a failed query goes
	// to the error page like any other load failure
	let query: unknown;
	if (serverEndPoint) {
		try {
			params = await validateEndpointParams(serverEndPoint, params);
		} catch (error) {
			if (error instanceof ValidationError) return notFound();
			throw error;
		}
		const loadSchema = endpointSchema(serverEndPoint, "load");
		if (loadSchema) {
			const queryRecord = searchParamsToRecord(url.searchParams);
			try {
				query = await validate(loadSchema, queryRecord);
			} catch (error) {
				// A form re-render's url is the POST's, and a form action can
				// drop query params that the load schema requires, so failing
				// validation here would lose the form errors. Fall back to the
				// raw query values instead and let the load make of them what
				// it can
				if (fromForm) {
					query = queryRecord;
				} else {
					const response = validationErrorResponse(error);
					if (response) return response;
					throw error;
				}
			}
		}
	}

	// Validate the search params against the page's `search` schema. Ones
	// that don't match get the error page, except in a form re-render, whose
	// url is the POST's (see above)
	const searchResult = await validateSearch(clientEndPoint.search, url.searchParams);
	if (!searchResult.ok && !fromForm) {
		return badRequest(searchResult.message);
	}
	pageOf(ev).search = searchResult.search;

	// The folder hooks already ran around this render (see `handle`, and
	// `renderErrorPage`), and their appData is on the event
	const serverParams = buildServerParams(ev, url, params, {
		...(query ? { query } : {}),
		search: searchResult.search,
	});
	// Promise-valued server data, streamed to the client after the critical
	// data (see the embedding block below)
	let deferredEntries: LoadDeferredEntry[] = [];

	// Pass the data into $props
	// TODO: Promise.all
	// NOTE: We're loading data from top to bottom, overriding as we go, and I'm
	// not sure if this is the best way to go
	let data = {};
	// Each route's server-only data (root layout to page), embedded into
	// the HTML so the first hydration doesn't refetch it (nav/loadData.ts)
	const loads: (Record<string, any> | null)[] = [];
	if (handler.layouts) {
		for (let layout of handler.layouts) {
			const layoutEndPoint: PageEndPoint | undefined = (await layout.endPoint())?.default;
			const layoutServerEndPoint = await loadLayoutServerEndPoint(layout);
			const layoutResponse = await loadClientAndServerData(
				url,
				params,
				serverParams,
				data,
				layoutEndPoint,
				layoutServerEndPoint,
				loads,
			);
			if (layoutResponse?.ok === false) {
				return layoutResponse;
			}
		}
	}
	// A page rendered on the server only keeps its data to itself: its layouts
	// get their own data, as they do in the browser
	const serverPage = clientEndPoint.render === "server";
	const layoutProps: Record<string, any> = { data: serverPage ? { ...data } : data, form };
	let endPointResponse = await loadClientAndServerData(
		url,
		params,
		serverParams,
		data,
		clientEndPoint,
		serverEndPoint,
		loads,
	);
	if (endPointResponse?.ok === false) {
		return endPointResponse;
	}
	let $props: Record<string, any> = { data, form };

	let styles = "";

	// If there are layouts, work our way upwards, pushing each component into
	// the default slot of its parent
	// TODO: Also handle layout server data
	// TODO: There's probably a nicer way to do this with reducers or something
	let component = clientEndPoint.component as ServerComponent;
	let slots: Record<string, ServerSlotRender> | undefined = undefined;
	// Which slot levels actually ran during the render below, so a layout
	// that never rendered its <slot /> (silently dropping the page
	// content) can be reported (see findMissingSlotLayout)
	const invokedLevels = new Set<number>();
	const trackSlot = (level: number, slot: ServerSlotRender): ServerSlotRender => {
		return ($slot, $context) => {
			invokedLevels.add(level);
			return slot($slot, $context);
		};
	};
	if (handler.layouts) {
		let slotFunctions: ServerSlotRender[] = [];
		// The last slot function will render the client component
		slotFunctions[handler.layouts.length] = trackSlot(
			handler.layouts.length,
			async (_, $context) => {
				let { body, head } = await (clientEndPoint.component as ServerComponent)(
					$props,
					serverPage ? withIslands($context) : $context,
				);
				styles += head;
				return serverPage ? serverPageBody(body) : body;
			},
		);
		for (let i = handler.layouts.length - 1; i >= 0; i--) {
			const layoutEndPoint: PageEndPoint | undefined = (await handler.layouts[i].endPoint())
				?.default;
			if (layoutEndPoint?.component) {
				if (i === 0) {
					component = layoutEndPoint.component as ServerComponent;
					slots = { _: slotFunctions[i + 1] };
				} else {
					slotFunctions[i] = trackSlot(i, async (_, $context) => {
						let { body, head } = await (layoutEndPoint.component as ServerComponent)(
							layoutProps,
							$context,
							{
								_: slotFunctions[i + 1],
							},
						);
						styles += head;
						return body;
					});
				}
			}
		}
	}

	let html;
	try {
		// Each request has its own page state, which reaches every
		// component through the root context, as `$context.$page`
		let { body, head } = handler.layouts?.length
			? await component(layoutProps, { $page: pageOf(ev) }, slots)
			: await component(
					$props,
					serverPage ? withIslands({ $page: pageOf(ev) }) : { $page: pageOf(ev) },
					slots,
				);
		if (serverPage) {
			if (!handler.layouts?.length) body = serverPageBody(body);
			body = islandModules(ev, body);
		}

		// Render the page's (and its layouts') head element data, if the
		// endpoint declared any. Layouts lose to the page (the nearest
		// endpoint wins, as with @head content), and everything loses to
		// the first title in the compiled head -- which mergeHead keeps
		let headData = "";
		const event = { url, params, data } as PageLoadEvent;
		const layoutEndPoints = await Promise.all(
			(handler.layouts ?? []).map(async (layout) => await layout.endPoint()),
		);
		const headPoints = [clientEndPoint, ...layoutEndPoints].reverse();
		for (const endPoint of headPoints) {
			const headElements =
				typeof endPoint.head === "function" ? await endPoint.head(event) : endPoint.head;
			if (headElements) {
				headData += headElements.map((element: HeadElement) => markupOf(element)).join("");
			}
		}

		// Put the form info in a JSON script so that it can be accessed on
		// the client. Form results often echo the submitted values back,
		// so they go through `jsonForScript` (like the server data
		// payload) rather than into an attribute
		if (form) {
			// With the name of the action that produced it, for `<Form>`
			const formAction = pageOf(ev).formAction;
			const actionAttribute = formAction ? ` data-action="${escapeHtml(formAction)}"` : "";
			body += `\n<script type="application/json" id="t-form-data"${actionAttribute}>${jsonForScript(form)}</script>`;
			const formValues = pageOf(ev).formValues;
			if (formValues) {
				body += `\n<script type="application/json" id="t-form-values">${jsonForScript(formValues)}</script>`;
			}
		}

		// Embed the routes' server-only data as json so the client's first
		// hydration reads it instead of making a `/~server` round trip
		// (nav/loadData.ts consumes it once and removes it). The condition
		// mirrors the client's `hasServerData`, so a route with only hooks or
		// actions still ships an all-null array that saves the refetch.
		// Promise values are left out and streamed as small scripts after
		// the page, so the render doesn't wait for them.
		if (routeHasServerData(handler)) {
			// A server page's own data is only for its HTML
			if (serverPage) loads[loads.length - 1] = null;
			const { criticalLoads, entries } = splitLoads(loads);
			deferredEntries = entries;
			const payload: {
				loads: (Record<string, any> | null)[];
				deferred?: DeferredMeta[];
				page?: { meta: unknown };
			} = { loads: criticalLoads };
			if (serverPage) {
				payload.page = { meta: clientEndPoint.meta };
			}
			if (entries.length > 0) {
				payload.deferred = entries.map((entry) => entry.meta);
			}
			const json = JSON.stringify(payload).replaceAll("<", "\\u003c");
			body += `\n<script type="application/json" id="t-server-data">${json}</script>`;
			// Nudge towards an explicit cache policy only when real data
			// was embedded (a payload of only nulls carries nothing)
			if (loads.some((load) => load !== null)) {
				warnUncachedEmbeddedData(ev, handler.path);
			}
		}

		styles += head;
		const locale = requestLocale(ev);
		if (locale && (status ?? 200) < 400) {
			headData += alternateLinks(ev, url, locale);
		}
		const cspNonce = requestCsp(ev)?.nonce;
		html = rewriteBaseInHtml(
			mergeHead(
				cspNonce && template ? addNonce(template, cspNonce) : template,
				pageAssets(ev, handler, styles, cspNonce) + headData,
			).replace("%COMPONENT_BODY%", body),
			requestBase(ev),
			locale?.localize,
		);
		if (locale) {
			html = setDocumentLocale(html, locale.locale);
		}
	} catch (error) {
		// TODO: Show a proper Error component
		html = '<span style="color: red">Script syntax error</span><p>' + error + "</p>";
		deferredEntries = [];
		console.log(error);
	}

	// A layout that never rendered <slot /> silently drops the whole page
	// content from the output; find and report the outermost one
	if (handler.layouts) {
		const missingLayout = findMissingSlotLayout(handler.layouts, invokedLevels);
		if (missingLayout !== undefined) {
			warnMissingSlotContent(missingLayout);
		}
	}

	const csp = requestCsp(ev);
	const streamed = deferredEntries.length > 0;
	const nonceSource = csp && `'nonce-${csp.nonce}'`;
	let sources: CspHashes | undefined = nonceSource
		? { script: [nonceSource], style: [nonceSource] }
		: undefined;
	// In hash mode, a page sent in one piece has its nonce swapped for hashes,
	// so an unchanged page has the same policy and HTML (and ETag) every time.
	// A streamed page keeps the nonce: its deferred data scripts are sent
	// after the policy
	if (csp && csp.settings.mode === "hash" && !streamed) {
		const hashed = await hashNonces(html, csp.nonce);
		html = hashed.html;
		sources = hashed.hashes;
	}
	const response = streamed
		? streamHtmlResponse(html, status ?? 200, deferredEntries, csp?.nonce)
		: new Response(html, {
				status: status ?? 200,
				headers: {
					"Content-Type": "text/html",
					// From the content, so a reload of an unchanged page can get a
					// 304 (not with a nonce, which is new in each response)
					ETag: await etagOf(html),
				},
			});
	if (csp && sources) {
		response.headers.set(cspHeaderName(csp.settings), cspPolicy(csp.settings.directives, sources));
	}
	return response;
}

/**
 * Streams a rendered page whose server data contained deferred values. The
 * page HTML (with skeletons/`with` branches) is sent immediately, then each
 * deferred value arrives as a tiny script that resolves its promise in the
 * client's hydration store. This is not component streaming: the SSR markup
 * for deferred values comes from the client's `$async`/`@await` boundaries.
 */
function streamHtmlResponse(
	html: string,
	status: number,
	entries: LoadDeferredEntry[],
	nonce: string | undefined,
): Response {
	const script = (text: string) => (nonce ? addNonce(text, nonce) : text);
	const encoder = new TextEncoder();
	const bodyEnd = html.lastIndexOf("</body>");
	const before = bodyEnd === -1 ? html : html.slice(0, bodyEnd);
	const after = bodyEnd === -1 ? "" : html.slice(bodyEnd);
	let cancelled = false;
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			const write = (text: string) => {
				if (cancelled) return;
				try {
					controller.enqueue(encoder.encode(text));
				} catch {
					// Client disconnected
				}
			};
			write(before + script(deferredBootstrapScript()));
			void Promise.all(
				entries.map(async (entry) => {
					try {
						write(script(deferredScript(entry.id, await entry.promise, false)));
					} catch (error) {
						write(script(deferredScript(entry.id, errorMessage(error), true)));
					}
				}),
			).finally(() => {
				write(after);
				if (cancelled) return;
				try {
					controller.close();
				} catch {
					// Already closed
				}
			});
		},
		cancel() {
			cancelled = true;
		},
	});
	return new Response(stream, {
		status,
		headers: { "Content-Type": "text/html" },
	});
}

/**
 * Creates the client-side deferred store before the inline resolve scripts
 * run. Guarded so a page with multiple deferred payloads doesn't replace a
 * store that still holds pending promises.
 */
function deferredBootstrapScript(): string {
	return (
		"<script>(()=>{const g=globalThis;if(g.__torporDeferred)return;" +
		"const e=new Map();const get=id=>{let x=e.get(id);if(!x){let resolve,reject;" +
		"const promise=new Promise((res,rej)=>{resolve=res;reject=rej});promise.catch(()=>{});" +
		"x={promise,resolve,reject};e.set(id,x)}return x};" +
		"g.__torporDeferred={get,resolve:(id,v)=>get(id).resolve(v)," +
		"reject:(id,m)=>get(id).reject(m instanceof Error?m:new Error(String(m)))}})()</script>"
	);
}

/** A script that settles one deferred entry in the hydration store. */
function deferredScript(id: string, value: unknown, rejected: boolean): string {
	// Both payloads go through `jsonForScript`: a rejection message can
	// contain `</script>` (e.g. one built from user input) just as a value can
	const payload = jsonForScript(rejected ? String(value) : value);
	return `<script>__torporDeferred.${rejected ? "reject" : "resolve"}(${jsonForScript(id)},${payload})</script>`;
}

/** Fields whose values aren't sent back to a re-rendered form. */
const SECRET_FIELD_RE = /password|passwd|passcode|secret|token/i;

/**
 * The values a user entered in a form, to show again when its submit failed:
 * one string per field, or an array for a repeated field. Files can't be put
 * back into an input, and secrets shouldn't be written into the page, so
 * they're left out. Undefined when the body can't be read again (e.g. the
 * action read `request.formData()` itself).
 */
async function formValuesOf(
	ev: ServerEvent,
): Promise<Record<string, string | string[]> | undefined> {
	let formData: FormData;
	try {
		formData = await ev.formData();
	} catch {
		return undefined;
	}
	const values = Object.create(null) as Record<string, string | string[]>;
	for (const key of new Set(formData.keys())) {
		if (SECRET_FIELD_RE.test(key)) continue;
		const strings = formData.getAll(key).filter((value) => typeof value === "string");
		if (strings.length === 0) continue;
		values[key] = strings.length > 1 ? strings : strings[0];
	}
	return values;
}

async function runAction(
	ev: ServerEvent,
	url: URL,
	handler: RouteHandler,
	serverEndPoint: PageServerEndPoint | undefined,
	params: Record<string, any>,
	query: URLSearchParams,
	template: string | undefined,
	refreshers?: Refreshers,
) {
	// The action name rides in the query, so look for a `?/name` key rather
	// than taking the first key -- the url may carry ordinary load query
	// params as well (e.g. `?page=3&/like`, or a default action posted to a
	// url that already has a query). A key that names a declared action also
	// matches (e.g. `?set`), and a form without an action attribute calls the
	// `default` action
	const actions = serverEndPoint?.actions;
	// Own keys only: names like `toString`, `constructor` or `__proto__` are
	// on Object.prototype, so a plain property read would resolve them and
	// invoke (or crash on) a prototype member instead of returning 404.
	const hasAction = (name: string): boolean =>
		actions !== undefined && Object.hasOwn(actions, name);
	const queryKeys = Array.from(query.keys());
	const actionKey =
		queryKeys.find((key) => key.startsWith("/")) ??
		queryKeys.find((key) => hasAction(key.replace(/^\//, "")));
	const actionName = (actionKey ?? "default").replace(/^\//, "");
	if (serverEndPoint !== undefined && actions !== undefined && Object.hasOwn(actions, actionName)) {
		const action = actions[actionName];
		if (action) {
			// CSRF defense in depth: form actions are state-changing POSTs, so
			// reject a browser-sent Origin that doesn't match this site. A
			// missing Origin (non-browser clients, some privacy modes) is
			// allowed, like SvelteKit's checkOrigin.
			const origin = ev.request.headers.get("Origin");
			if (origin !== null) {
				let sameOrigin = false;
				try {
					sameOrigin = new URL(origin).origin === url.origin;
				} catch {
					// A malformed Origin can't be trusted
				}
				if (!sameOrigin) {
					return forbidden("Cross-site form submissions are forbidden");
				}
			}
			if (actionName === "load" || actionName === "params") {
				// These names are reserved in the endpoint's schema map: `load`
				// validates the query string and `params` the route params, so
				// an action with one of these names would get the wrong schema
				// applied to its form data
				throw new Error(
					`The action name "${actionName}" is reserved. ` +
						`Rename the action (and its schema key, if any), e.g. to "save".`,
				);
			}
			// Route params come from the URL, so a failed validation means the
			// resource doesn't exist
			try {
				params = await validateEndpointParams(serverEndPoint, params);
			} catch (error) {
				if (error instanceof ValidationError) return notFound();
				throw error;
			}

			// The folder hooks already ran around the action (see `handle`), so
			// an auth hook can reject an unauthenticated request before it gets
			// schema errors back
			let result: Response | undefined | void;
			try {
				// If the endpoint declares a schema for this action, validate the
				// submitted form data and reject with 422 if it fails. The form
				// data is parsed on the event, so the action's `event.form()` /
				// `event.formData()` share this read of the body
				const values: { form?: unknown } = {};
				const schema = endpointSchema(serverEndPoint, actionName);
				if (schema) {
					values.form = await validate(schema, await formDataToRecord(await ev.formData()));
				}
				result = await action(buildServerParams(ev, url, params, values));
			} catch (error) {
				// A failed schema is the action's result, like an `unprocessable`
				// it returned: without javascript, the page re-renders with it
				const response = validationErrorResponse(error);
				if (!response) throw error;
				result = response;
			}

			if (ev.request.headers.has("X-Torpor-Form-Submit")) {
				// If the form was submitted from javascript, just return the
				// response and it will be handled on the client
				// TODO: Should we make the user return a response??
				result ??= ok();
				// Name the action, so the client's `<Form>` can tell whether the
				// result is its own (a fresh response, as a returned one may be
				// immutable)
				result = new Response(result.body, result);
				result.headers.set(FORM_ACTION_HEADER, actionName);

				// If it's a redirect, we need to stop the browser handling it
				if (result.status >= 300 && result.status <= 399) {
					const location = result.headers.get("Location") ?? "";
					result = ok();
					// (Not empty, as some servers and proxies drop empty headers)
					result.headers.set("X-Torpor-Form-Redirect", "1");
					result.headers.set("Location", location);
					return result;
				}

				// Send the refreshed page's data back with the result, so the
				// client doesn't have to ask for it
				// (and the queries it asked for)
				if (
					refreshers &&
					(ev.request.headers.has(REFRESH_HEADER) || ev.request.headers.has(QUERIES_HEADER))
				) {
					return (await withRefreshes(ev, result, refreshers, false)) ?? result;
				}

				return result;
			} else if (
				!result ||
				(result.status >= 200 && result.status <= 299) ||
				(result.status >= 400 && result.status <= 499)
			) {
				// If the form was submitted without javascript, and there was
				// no result, an ok result, or a 4xx error, re-render the view
				// with the form result. The server hooks ran around the action
				// and this re-render, so loads guarding on their appData (e.g. an
				// auth hook's user) see the same data as the action did
				// Keep the query string, so that loads validating the query see
				// the same values as the original GET. If the form action
				// dropped params that the load schema requires, loadView falls
				// back to the raw query instead of failing validation
				const newUrl = new URL(url.pathname + url.search, url);
				const formStatus = result?.status;
				let formMessage = await result?.text();
				const page = pageOf(ev);
				page.formAction = actionName;
				if (formMessage && result?.headers.get("Content-Type")?.includes("application/json")) {
					page.form = JSON.parse(formMessage);
					formMessage = undefined;
				} else {
					page.form = {};
				}
				// Set status and message if they haven't already been set,
				// which means that you can just return e.g. forbidden() or
				// forbidden("no!") and there will be something you can work
				// with in your component, or you can set a completely custom
				// object with whatever info you need
				page.form!.status ??= formStatus ?? 0;
				page.form!.message ??= formMessage ?? "";
				// A failed submit shows the form again, so give it back what
				// the user entered (see `formValuesOf`)
				if (formStatus !== undefined && formStatus >= 400) {
					page.formValues = await formValuesOf(ev);
				}
				return await loadView(ev, newUrl, handler, params, template, formStatus, page.form, true);
			} else {
				// If the form was submitted without javascript and there was a
				// redirect or server error, just return the result to handle it
				// as normal
				return result;
			}
		}
	}

	return notFound();
}

/** An endpoint's `getBatch` handler, loosely typed. */
type GetBatchHandler = (
	events: any[],
) => readonly (Response | undefined | void)[] | Promise<readonly (Response | undefined | void)[]>;

/**
 * Hands a batched query's validated event to its endpoint's `getBatch`
 * handler, resolving with its response once the batch has run.
 */
type BatchGet = (handler: GetBatchHandler, event: unknown) => Promise<Response | undefined | void>;

/** The most queries a batch can hold. */
const MAX_BATCHED_QUERIES = 100;

/**
 * Runs a batch of client queries (see `QUERY_BATCH_HEADER`): each through its
 * route's hooks and middleware, as a request for it would, at the same time.
 * Queries to an endpoint with a `getBatch` handler wait until every query in
 * the batch has reached its handler (or finished without it), then that
 * endpoint answers them all in one call. Responds with `{ results }`, each
 * query's status and JSON body by its url; a body that isn't JSON (or a
 * redirect) is left out (`raw: true`) for the client to ask for itself.
 */
async function runQueryBatch(
	ev: ServerEvent,
	runQuery: (key: string, batch?: BatchGet) => Promise<Response | undefined>,
): Promise<Response> {
	let body: unknown;
	try {
		body = await ev.request.json();
	} catch {
		return badRequest("A query batch must be a JSON array of urls");
	}
	const keys = [...new Set(siteKeys(body))].slice(0, MAX_BATCHED_QUERIES);

	// The endpoints' batches, run once every query has arrived (or finished)
	const groups = new Map<
		GetBatchHandler,
		{ event: unknown; resolve: (r: unknown) => void; reject: (e: unknown) => void }[]
	>();
	let waiting = keys.length;
	const arrived = () => {
		if (--waiting > 0) return;
		for (const [handler, calls] of groups) {
			Promise.resolve()
				.then(() => handler(calls.map((call) => call.event)))
				.then(
					(responses) => calls.forEach((call, i) => call.resolve(responses[i])),
					(error) => calls.forEach((call) => call.reject(error)),
				);
		}
		groups.clear();
	};

	const results: Record<string, unknown> = {};
	await Promise.all(
		keys.map(async (key) => {
			let counted = false;
			const count = () => {
				if (counted) return;
				counted = true;
				arrived();
			};
			const batch: BatchGet = (handler, event) =>
				new Promise((resolve, reject) => {
					let calls = groups.get(handler);
					if (!calls) groups.set(handler, (calls = []));
					calls.push({ event, resolve: resolve as (r: unknown) => void, reject });
					count();
				});
			let response: Response | undefined;
			try {
				response = await runQuery(key, batch);
			} catch (error) {
				console.error(`The batched query ${key} failed`, error);
				results[key] = { status: 500 };
				return;
			} finally {
				count();
			}
			results[key] = await batchResult(response);
		}),
	);
	// (Not `Response.json`, which older versions of the Node adapter sent
	// without its body)
	return new Response(JSON.stringify({ results }), {
		headers: { "Content-Type": "application/json" },
	});
}

/** A batched query's result: its status, and its JSON body when it has one. */
async function batchResult(response: Response | undefined): Promise<unknown> {
	if (!response) return { status: 404 };
	const type = response.headers.get("Content-Type") ?? "";
	if (response.status >= 300 && response.status <= 399)
		return { status: response.status, raw: true };
	if (!type.includes("application/json")) {
		return response.ok ? { status: response.status, raw: true } : { status: response.status };
	}
	try {
		return { status: response.status, data: await response.json() };
	} catch {
		return { status: response.status, raw: true };
	}
}

/** The site paths in a list of urls from the client. */
function siteKeys(keys: unknown): string[] {
	if (!Array.isArray(keys)) return [];
	return keys.filter((key): key is string => typeof key === "string" && /^\/(?![/\\])/.test(key));
}

/** Loads the data a client action or command asked to have sent back with it. */
type Refreshers = {
	/** Loads a page's server data, as a data request does. */
	page: (refreshPath: string) => Promise<Response | undefined>;
	/** Runs a query's `get` handler. */
	query: (key: string) => Promise<Response | undefined>;
};

/** The most queries a call can ask to refresh in its response. */
const MAX_REFRESHED_QUERIES = 20;

/**
 * Combines a successful client action's or command's result with the data it
 * asked to refresh: the page's server data (`REFRESH_HEADER`) and the results
 * of chosen queries (`QUERIES_HEADER`). The body is `{ form, status, data,
 * queries }`, with the result's headers (cookies included). Returns undefined
 * to send the result as it is: when it failed or sent a file, or nothing
 * could be refreshed. Data that can't be sent in one response (a load or query
 * that redirected or failed, or deferred values that stream) is left out, and
 * the client asks for it separately, as before.
 *
 * @param keepBody Whether the result's body must reach the client as it is,
 * so a body that isn't JSON (or empty) sends the result unchanged
 */
async function withRefreshes(
	ev: ServerEvent,
	result: Response,
	refreshers: Refreshers,
	keepBody: boolean,
): Promise<Response | undefined> {
	if (result.status < 200 || result.status > 299 || result.headers.has("Content-Disposition")) {
		return;
	}

	let form: unknown;
	if (result.headers.get("Content-Type")?.includes("application/json")) {
		try {
			form = await result.clone().json();
		} catch {
			// Not actually json: send the result as it is
			return;
		}
	} else if (keepBody && (await result.clone().text()) !== "") {
		return;
	}

	let data: unknown;
	const refreshPath = ev.request.headers.get(REFRESH_HEADER);
	if (refreshPath) {
		data = await readJson(
			() => refreshers.page(refreshPath),
			"Refreshing the page's data after an action failed",
		);
	}

	let queries: Record<string, unknown> | undefined;
	for (const key of queryKeys(ev.request.headers.get(QUERIES_HEADER))) {
		const value = await readJson(
			() => refreshers.query(key),
			`Refreshing the query ${key} after a call failed`,
		);
		if (value !== undefined) (queries ??= {})[key] = value;
	}

	if (data === undefined && queries === undefined) return;

	const headers = new Headers(result.headers);
	headers.set("Content-Type", "application/json");
	headers.delete("Content-Length");
	headers.set(REFRESHED_HEADER, "1");
	return new Response(JSON.stringify({ form, status: result.status, data, queries }), {
		// A 204 can't have a body, so the result's status goes in it instead
		status: result.status === 204 || result.status === 205 ? 200 : result.status,
		headers,
	});
}

/**
 * The JSON body of a refresh's response, or undefined when it can't be sent
 * with the result (it failed, redirected, or streams deferred values). The
 * client asks for that data separately, which shows any error then.
 */
async function readJson(
	load: () => Promise<Response | undefined>,
	failure: string,
): Promise<unknown> {
	let response: Response | undefined;
	try {
		response = await load();
	} catch (error) {
		console.error(failure, error);
		return;
	}
	const type = response?.headers.get("Content-Type") ?? "";
	if (!response?.ok || !type.includes("application/json") || response.redirected) return;
	try {
		return await response.json();
	} catch {
		return;
	}
}

/** The query keys in `QUERIES_HEADER`: site paths, at most `MAX_REFRESHED_QUERIES`. */
function queryKeys(header: string | null): string[] {
	if (!header) return [];
	let keys: unknown;
	try {
		keys = JSON.parse(header);
	} catch {
		return [];
	}
	return siteKeys(keys).slice(0, MAX_REFRESHED_QUERIES);
}

/**
 * Whether the route has any server-side code to run (a page or layout server
 * endpoint, or a folder hook) — the same condition the client uses to decide
 * whether to make a `/~server` request (nav/loadData.ts's `hasServerData`).
 * When it holds, the render embeds a server-data payload so the first
 * hydration skips that request.
 */
function routeHasServerData(handler: RouteHandler): boolean {
	// A server page's data request also brings its HTML, and its first load
	// sends its meta
	if (handler.render === "server") return true;
	if (handler.serverHooks && handler.serverHooks.length > 0) return true;
	if (handler.serverEndPoint) return true;
	return (handler.layouts ?? []).some((layout) => !!layout.serverEndPoint);
}

async function loadClientAndServerData(
	url: URL,
	params: Record<string, any>,
	serverParams: ServerLoadEvent,
	data: Record<string, any>,
	clientEndPoint?: PageEndPoint,
	serverEndPoint?: PageServerEndPoint,
	loads?: (Record<string, any> | null)[],
) {
	if (clientEndPoint?.load) {
		const clientParams = buildClientParams(
			url,
			params,
			data,
			serverParams.search,
			serverParams.locale,
		);
		const clientResponse = await clientEndPoint.load(clientParams);
		if (clientResponse) {
			if (clientResponse.ok) {
				const clientData = await readResponseBody(clientResponse);
				if (clientData) Object.assign(data, clientData);
			} else {
				return clientResponse;
			}
		}
	}
	let serverData: Record<string, any> | null = null;
	if (serverEndPoint?.load) {
		const serverResponse = await serverEndPoint.load(serverParams);
		if (serverResponse) {
			if (serverResponse.ok) {
				serverData = (await readResponseBody(serverResponse)) ?? null;
				if (serverData) Object.assign(data, serverData);
			} else {
				return serverResponse;
			}
		}
	}
	// Record this route's server-only data, aligned with the page and its
	// layouts (root to leaf), so the render can embed it for hydration
	loads?.push(serverData);
}

function buildClientParams(
	url: URL,
	params: Record<string, any>,
	data: Record<string, any>,
	search: Record<string, any>,
	locale: string | undefined,
) {
	return {
		url,
		params,
		search,
		locale,
		data,
	};
}

/**
 * The layout paths a data request asked to reuse, from the `X-Torpor-Reuse`
 * header (a JSON array). A malformed header is ignored rather than failing the
 * request -- the client just gets the layouts loaded again.
 */
function reusedLayoutPaths(ev: ServerEvent): Set<string> {
	const header = ev.request.headers.get(DATA_REUSE_HEADER);
	if (!header) return new Set();
	try {
		const paths = JSON.parse(header) as unknown;
		if (Array.isArray(paths)) {
			return new Set(paths.filter((p): p is string => typeof p === "string"));
		}
	} catch {
		// Not valid json
	}
	return new Set();
}

/**
 * The url user code (hooks, loads, actions, `@head`) should see. Client-side
 * data fetches append `/~server` to the page url, but that suffix is an
 * internal detail: without stripping it, `event.url.pathname` would differ
 * between the server-rendered page and its `~server` request, so a hook
 * guarding on the path (e.g. `path !== "/setup"`) would misfire.
 */
function requestUrl(url: URL): URL {
	if (!url.pathname.endsWith("/~server")) return url;
	const path = url.pathname.slice(0, -"/~server".length) || "/";
	return new URL(path + url.search, url);
}

function buildServerParams(
	ev: ServerEvent,
	url: URL,
	params: Record<string, any>,
	values: { json?: unknown; form?: unknown; query?: unknown; search?: Record<string, any> } = {},
): ServerLoadEvent {
	const logicalUrl = requestUrl(url);
	return {
		url: logicalUrl,
		params,
		// Validated by the page's `search` schema when it's been checked (page
		// renders and data requests), and the raw values otherwise
		search: values.search ?? searchParamsToRecord(logicalUrl.searchParams),
		locale: ev.locale,
		// Shared by the whole request, so that hooks, middleware, loads and
		// actions all see the same data
		appData: ev.appData,
		request: ev.request,
		// The inputs may have been validated already, in which case the request
		// body has been consumed and the parsed values are returned instead.
		// Their types come from the endpoint's schemas, so they are loosely
		// typed here
		json: (): Promise<any> =>
			values.json !== undefined ? Promise.resolve(values.json) : ev.json(),
		form: async (): Promise<any> =>
			values.form !== undefined
				? Promise.resolve(values.form)
				: formDataToRecord(await ev.formData()),
		formData: (): Promise<FormData> => ev.formData(),
		query: (): Promise<any> =>
			values.query !== undefined
				? Promise.resolve(values.query)
				: Promise.resolve(searchParamsToRecord(logicalUrl.searchParams)),
		cookies: ev.cookies,
		headers: ev.headers,
		session: ev.session,
		flash: ev.flash,
		cache: (options) => ev.cache(options),
		waitUntil: (promise) => ev.waitUntil(promise),
		adapter: ev.adapter,
	};
}

/**
 * The `<link rel="alternate" hreflang>` tags for a page in each of the site's
 * locales (and `x-default`, for the default locale), so search engines can
 * match its translations up. They're absolute urls, on the site's origin when
 * it's set.
 */
function alternateLinks(ev: ServerEvent, url: URL, locale: RequestLocale): string {
	const { i18n } = locale;
	const base = (locale.origin ?? ev.url.origin) + requestBase(ev);
	const href = (l: string) => escapeHtml(base + localizePath(url.pathname, l, i18n));
	return (
		i18n.locales
			.map((l) => `<link rel="alternate" hreflang="${escapeHtml(l)}" href="${href(l)}">`)
			.join("") + `<link rel="alternate" hreflang="x-default" href="${href(i18n.defaultLocale)}">`
	);
}

/** Sets the `lang` and `dir` of a page's `<html>` element to its locale's. */
function setDocumentLocale(html: string, locale: string): string {
	return html.replace(/<html\b([^>]*)>/i, (_, attributes: string) => {
		const rest = attributes.replace(/\s(lang|dir)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
		return `<html lang="${escapeHtml(locale)}" dir="${textDirection(locale)}"${rest}>`;
	});
}

/**
 * Renders a head element as markup. Attribute values are escaped, since
 * they can come from user data (e.g. a post title passed to `seo()`).
 */
function markupOf(element: HeadElement): string {
	if ("title" in element) {
		return `<title>${escapeHtml(element.title)}</title>`;
	}
	if ("name" in element) {
		return `<meta name="${escapeHtml(element.name)}" content="${escapeHtml(element.content)}" />`;
	}
	return `<meta property="${escapeHtml(element.property)}" content="${escapeHtml(element.content)}" />`;
}

function escapeHtml(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
}
