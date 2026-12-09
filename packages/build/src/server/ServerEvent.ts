import { addBaseToPath } from "../site/basePath";
import { requestBase, requestLocale } from "../site/requestBase";
import CookieHelper from "./CookieHelper";
import FlashHelper from "./FlashHelper";
import HeaderHelper from "./HeaderHelper";
import SessionHelper from "./SessionHelper";
import type CacheOptions from "./types/CacheOptions";
import type { AppDataOf } from "../types/AppData";

export default class ServerEvent {
	request: Request;
	response: Response | undefined | void;
	/**
	 * Set when the route handler (or a middleware enter hook) threw an
	 * error. Exit hooks can return a Response to handle it; if none does,
	 * the error is rethrown to the caller.
	 */
	error: unknown;
	// TODO: Should we cast types??
	params?: Record<string, string>;
	/**
	 * Data shared by everything that handles this request: middleware, folder
	 * hooks (as `event.appData`), and the loads and actions they run around.
	 * Folder hooks run before route middleware, so a route's guard can read
	 * e.g. the user that an auth hook loaded.
	 */
	appData: AppDataOf = {} as AppDataOf;
	/**
	 * The request's locale, from its url (`/fr/about`), when the site has
	 * locales (`site.i18n`). Set before any middleware runs.
	 */
	locale: string | undefined;

	adapter: any;

	cookies: CookieHelper;
	headers: HeaderHelper;
	session: SessionHelper;
	flash: FlashHelper;

	// Parsed once per request; Server.fetch passes the URL it already needed
	// for matching so it isn't parsed twice
	#url: URL | undefined;

	// The request's form body, parsed at most once per request: the schema
	// validation and the event's `form()`/`formData()` accessors share a
	// single read, since a request body can't be read twice
	#formData: Promise<FormData> | undefined;

	// The merged `cache()` settings, if any
	#cache: CacheOptions | undefined;

	/** The request URL, parsed lazily. */
	get url(): URL {
		return (this.#url ??= new URL(this.request.url));
	}

	constructor(request: Request, params?: Record<string, string>, url?: URL) {
		this.request = request;
		this.params = params;
		this.#url = url;
		this.cookies = new CookieHelper(request);
		this.headers = new HeaderHelper(request);
		this.session = new SessionHelper(this.cookies);
		this.flash = new FlashHelper(this.cookies);

		// Adapters may have added the `adapter` property to globalThis
		// @ts-ignore
		this.adapter = globalThis.adapter;
	}

	addHeaders(): void {
		if (!this.response) {
			throw new Error("Response not created yet");
		}

		try {
			this.#addHeaders();
		} catch (e) {
			// The headers of a Response obtained from `fetch()` are immutable,
			// so an endpoint that returns a fetched Response directly would
			// otherwise kill the whole request (and process) -- swap in a
			// mutable clone and write the headers to that instead
			if (!(e instanceof TypeError)) throw e;
			this.response = new Response(this.response.body, this.response);
			this.#addHeaders();
		}
	}

	#addHeaders(): void {
		for (let cookie of this.cookies.cookies.values()) {
			this.response!.headers.append("set-cookie", cookie);
		}

		for (let header of this.headers.headers.entries()) {
			this.response!.headers.append(header[0], header[1]);
		}

		// Redirect locations are written base-free and locale-free, so that
		// user code isn't aware of the base path, and a redirect stays in the
		// request's locale. The base belongs to the site handling this request,
		// not to module state (several sites can share a process)
		const base = requestBase(this);
		const localize = requestLocale(this)?.localize;
		if (base || localize) {
			const location = this.response!.headers.get("Location");
			if (location) {
				const rewritten = addBaseToPath(localize ? localize(location) : location, base);
				if (rewritten !== location) {
					this.response!.headers.set("Location", rewritten);
				}
			}
		}
	}

	/**
	 * Sets how the response may be cached (`Cache-Control` and `Vary`). Calls
	 * are merged, with the most restrictive setting winning. See
	 * `CacheOptions`.
	 */
	cache(options: CacheOptions): void {
		const current = this.#cache;
		if (!current) {
			this.#cache = { ...options, vary: options.vary ? [...options.vary] : undefined };
			return;
		}
		const min = (a?: number, b?: number) =>
			a === undefined ? b : b === undefined ? a : Math.min(a, b);
		current.maxAge = min(current.maxAge, options.maxAge);
		current.sMaxAge = min(current.sMaxAge, options.sMaxAge);
		current.staleWhileRevalidate = min(current.staleWhileRevalidate, options.staleWhileRevalidate);
		if (options.private !== undefined) {
			current.private = current.private === true || options.private;
		}
		current.noStore = current.noStore || options.noStore;
		if (options.vary) {
			current.vary = Array.from(new Set([...(current.vary ?? []), ...options.vary]));
		}
	}

	/** The merged `cache()` settings, if any were set. */
	get cacheOptions(): CacheOptions | undefined {
		return this.#cache;
	}

	/**
	 * Keeps background work running after the response is sent, e.g.
	 * refreshing a cache or logging. On Cloudflare this is the worker's
	 * `ctx.waitUntil`, without which the work would be cut off; elsewhere the
	 * promise just runs on. Either way a rejection is logged rather than left
	 * unhandled.
	 */
	waitUntil(promise: Promise<unknown>): void {
		const handled = promise.catch((error) => {
			console.error("[torpor] Background work failed:", error);
		});
		this.adapter?.ctx?.waitUntil?.(handled);
	}

	/**
	 * Reads the request body as JSON.
	 */
	json(): Promise<unknown> {
		return this.request.json();
	}

	/**
	 * Reads the request body as the web standard FormData object. The body is
	 * parsed at most once per request, so that everything that reads the form
	 * (schema validation, `event.form()`, `event.formData()`) shares the read.
	 */
	formData(): Promise<FormData> {
		return (this.#formData ??= this.request.formData());
	}
}
