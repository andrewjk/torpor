import { addBaseToPath, getBasePath } from "../site/basePath";
import { localizePath } from "../site/locale";
import client from "../state/client";
import type TypedResponse from "../response/TypedResponse";
import type { ParseRouteParams } from "../types/ParseRouteParams";
import type ServerLoadEvent from "../types/ServerLoadEvent";
import type { StandardSchemaV1 } from "../types/StandardSchema";
import { type ApiQueryFor, type ApiRequestBody, type ApiResult, appendQuery, request } from "./api";
import { redirectTo } from "./formSubmit";
import { clearCachedData } from "./invalidate";
import {
	keepRefreshedPageData,
	keepRefreshedQueries,
	queriesHeaders,
	readRefreshedBody,
	refreshHeaders,
} from "./refresh";
import reload from "./reload";
import { pendingCaller } from "./pending";
import { cachedQuery, holdOverride, isQueryOptimistic, refreshQuery } from "./queryCache";
import { callFetch } from "./clientMiddleware";
import type { ClientContextOf } from "./clientMiddleware";
import { batchedQuery } from "./queryBatch";
import { fillRoute } from "./route";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** The route annotation on a handler's event, or `never` when it has none. */
type HandlerRoute<Handler> = Handler extends (event: infer Event) => any
	? Event extends ServerLoadEvent<infer Route, any, any, any, any, any>
		? Route extends string
			? string extends Route
				? never
				: Route
			: never
		: never
	: never;

/** The handlers of a route file: its own functions, and a page's actions. */
type Handlers<Endpoint> =
	| Endpoint[keyof Endpoint]
	| (Endpoint extends { actions?: infer Actions } ? NonNullable<Actions>[keyof Actions] : never);

/**
 * The route path of a `+server` or `+page.server` file, read from its
 * handlers' route annotation (`satisfies ServerEndPoint<"/api/posts/[id]">`).
 * Any string when the file isn't annotated, or its handlers don't take the
 * event.
 */
export type EndpointRoute<Endpoint> = [HandlerRoute<NonNullable<Handlers<Endpoint>>>] extends [
	never,
]
	? string
	: HandlerRoute<NonNullable<Handlers<Endpoint>>>;

/** A route param's value in a call: numbers are converted to strings. */
export type ParamValue = string | number;

/** The route params a call needs to fill in its route's dynamic segments. */
type CallParams<Route extends string> = {
	[Key in keyof ParseRouteParams<Route>]: ParseRouteParams<Route>[Key] | number;
};

/** The `params` option: required when the route has required dynamic segments. */
type ParamsOption<Route extends string> = string extends Route
	? { params?: Record<string, ParamValue> }
	: [keyof ParseRouteParams<Route>] extends [never]
		? { params?: undefined }
		: {} extends CallParams<Route>
			? { params?: CallParams<Route> }
			: { params: CallParams<Route> };

/** The route params argument: left out for static routes, optional when nothing is required. */
export type ParamsArg<Route extends string> = string extends Route
	? [params?: Record<string, ParamValue>]
	: [keyof ParseRouteParams<Route>] extends [never]
		? []
		: {} extends CallParams<Route>
			? [params?: CallParams<Route>]
			: [params: CallParams<Route>];

/** The options argument: optional when nothing in it is required. */
export type OptionsArg<Options> = {} extends Options ? [options?: Options] : [options: Options];

/** The `+server` methods a command can call. */
export type CommandMethod = "post" | "patch" | "put" | "del";

/**
 * The values a call sends for the server's middleware: what the typed
 * middleware named in the endpoint's type read from the client (their
 * `fromClient` schemas). Client middleware can send them too.
 */
export type CallContext<Endpoint> = Endpoint extends { middleware: infer Middleware }
	? Partial<ClientContextOf<Middleware>> & Record<string, unknown>
	: Record<string, unknown>;

/** Options for `query`. */
export type QueryOptions<Endpoint extends object> = ParamsOption<EndpointRoute<Endpoint>> & {
	/** The query params, typed by the endpoint's `get` schema when it has one. */
	query?: ApiQueryFor<Endpoint, "get">;
	/**
	 * How long to keep the result, in milliseconds, so that calls for the same
	 * url in that time share it. Calls made while a request is in flight
	 * always share it.
	 */
	staleTime?: number;
	/**
	 * Whether to send the query in a batch with the other batched queries made
	 * before the current task ends (e.g. one per row of a list), in one
	 * request. The server runs them together, and an endpoint with a
	 * `getBatch` handler answers its queries in one call. Ignored with `init`.
	 */
	batch?: boolean;
	/** Values to send for the server's middleware. Batched queries can't have them. */
	context?: CallContext<Endpoint>;
	/** Extra fetch options. */
	init?: RequestInit;
};

/**
 * A `get` endpoint's parsed result, which an optimistic update changes: `any`
 * when its response isn't typed.
 */
export type QueryData<Endpoint extends { get?: unknown }> =
	unknown extends Exclude<ApiResult<NonNullable<Endpoint["get"]>>, Response>
		? any
		: Exclude<ApiResult<NonNullable<Endpoint["get"]>>, Response>;

/** Options for `override`: which of the endpoint's queries it changes. */
export type OverrideOptions<Endpoint extends object> = ParamsOption<EndpointRoute<Endpoint>> & {
	/** The query params, as passed to `query`. */
	query?: ApiQueryFor<Endpoint, "get">;
};

/** A query a call refreshes, named with `queryRef`. */
export type QueryRef = {
	/** The query's url, without the base path. */
	readonly key: string;
};

/** An optimistic update to a query's result, made with `override`. */
export type QueryOverride = QueryRef & {
	/** Returns the query's expected result from its current one. */
	readonly update: (current: any) => unknown;
};

/** Options for a command call. */
export type CommandOptions<Handler, Endpoint = unknown> = {
	/** The request body, sent as JSON when it's an object. */
	body?: ApiRequestBody<Handler>;
	/**
	 * Optimistic updates (from `override`) to show in queries while the call
	 * runs. They're dropped when it settles, and the queries reload if it
	 * succeeded.
	 */
	optimistic?: readonly QueryOverride[];
	/**
	 * Queries (from `queryRef`) to reload after the call succeeds. Their
	 * results come back in the same response, and the `$async` getters reading
	 * them re-run with those results. Queries with optimistic updates are
	 * reloaded this way too.
	 */
	queries?: readonly QueryRef[];
	/** Values to send for the server's middleware. */
	context?: CallContext<Endpoint>;
	/** Extra fetch options. */
	init?: RequestInit;
};

/** The callers `command` returns: one per command method the endpoint defines. */
export type CommandCalls<Endpoint extends object> = {
	[
		Method in CommandMethod & keyof Endpoint as NonNullable<Endpoint[Method]> extends (
			event: any,
		) => any
			? Method
			: never
	]: PendingCaller<
		(
			options?: CommandOptions<NonNullable<Endpoint[Method]>, Endpoint>,
		) => Promise<ApiResult<NonNullable<Endpoint[Method]>>>
	>;
};

/**
 * A caller with a reactive `pending` property: the number of its calls in
 * flight (for this url and method or action), e.g. to disable a button.
 */
export type PendingCaller<Caller> = Caller & {
	/** The number of calls in flight, read reactively. */
	readonly pending: number;
};

/** A value an action call can put into its form data. Arrays repeat the field. */
export type ActionFormValue = string | number | boolean | bigint | Date | Blob | null | undefined;

/** The form values an action accepts: its schema's fields, when it has one. */
type ActionForm<Handler> = Handler extends (event: infer Event) => any
	? Event extends { form: () => Promise<infer Form> }
		? { [Key in keyof Form]?: ActionFormValue | readonly ActionFormValue[] }
		: Record<string, ActionFormValue | readonly ActionFormValue[]>
	: Record<string, ActionFormValue | readonly ActionFormValue[]>;

/** Options for an action call. */
export type ActionOptions<Handler, Endpoint = unknown> = {
	/** The submitted form: a form element, `FormData`, or an object of field values. */
	form?: HTMLFormElement | FormData | ActionForm<Handler>;
	/**
	 * Whether to clear cached page data and reload the current page after the
	 * action succeeds, as a `<Form>` submit does. Defaults to true.
	 */
	refresh?: boolean;
	/**
	 * Optimistic updates (from `override`) to show in queries while the action
	 * runs. They're dropped when it settles, and the queries reload if it
	 * succeeded.
	 */
	optimistic?: readonly QueryOverride[];
	/**
	 * Queries (from `queryRef`) to reload after the call succeeds. Their
	 * results come back in the same response, and the `$async` getters reading
	 * them re-run with those results. Queries with optimistic updates are
	 * reloaded this way too.
	 */
	queries?: readonly QueryRef[];
	/** Values to send for the server's middleware. */
	context?: CallContext<Endpoint>;
	/** Extra fetch options. */
	init?: RequestInit;
};

/** The JSON body an action sends back when it fails (4xx), e.g. schema issues. */
export type ActionFailure = {
	message?: string;
	issues?: readonly StandardSchemaV1.Issue[];
	[key: string]: unknown;
};

/** The typed JSON body of a handler's response, or `unknown`. */
export type ResponseBody<Handler> = Handler extends (event: any) => any
	? Exclude<Awaited<ReturnType<Handler>>, void | undefined> extends TypedResponse<infer Body>
		? Body
		: unknown
	: unknown;

/**
 * What an action call resolves to: its JSON response and status, or the
 * failure (4xx) it returned. `location` is set when it redirected.
 */
export type ActionResult<Body> =
	| { ok: true; status: number; data: Body | undefined; location?: string }
	| { ok: false; status: number; data: ActionFailure | undefined; location?: undefined };

/** The callers `action` returns: one per action the page defines. */
export type ActionCalls<Endpoint extends object> = {
	[Name in keyof ActionsOf<Endpoint> & string]: PendingCaller<
		(
			options?: ActionOptions<ActionsOf<Endpoint>[Name], Endpoint>,
		) => Promise<ActionResult<ResponseBody<ActionsOf<Endpoint>[Name]>>>
	>;
};

/** A page's actions, from its `+page.server` file's type. */
export type ActionsOf<Endpoint> = Endpoint extends { actions?: infer Actions }
	? NonNullable<Actions>
	: never;

// ---------------------------------------------------------------------------
// Calls
// ---------------------------------------------------------------------------

/**
 * Reads data from a `+server` endpoint's `get` handler, e.g.
 *
 * ```ts
 * import type PostsServer from "@/routes/api/posts/[id]/+server";
 * const post = await query<typeof PostsServer>("/api/posts/[id]", { params: { id } });
 * ```
 *
 * The endpoint comes in as a type-only import, so no server code reaches the
 * client. The path must be the endpoint's route (read from its
 * `ServerEndPoint<"/api/posts/[id]">` annotation), and the params and query
 * are typed by the route and the `get` schema. JSON responses are parsed, and
 * failed requests (non-2xx) throw.
 *
 * Calls for the same url share a request in flight, and its result for
 * `staleTime` when that's set. An `$async` getter that calls `query` re-runs
 * when the url is invalidated (`invalidate`), and after a successful action.
 *
 * @param path The endpoint's route path
 * @param options The route params, query and extra fetch options
 */
export function query<Endpoint extends { get?: unknown }>(
	path: EndpointRoute<Endpoint>,
	...[options]: OptionsArg<QueryOptions<Endpoint>>
): Promise<ApiResult<NonNullable<Endpoint["get"]>>> {
	const key = queryKey(path, options?.params, options?.query);
	return cachedQuery(key, options?.staleTime ?? 0, () =>
		options?.batch && !options.init && !options.context
			? batchedQuery(key)
			: request(
					"get",
					addBaseToPath(key, getBasePath()),
					undefined,
					options?.init,
					options?.context,
				),
	) as Promise<ApiResult<NonNullable<Endpoint["get"]>>>;
}

/**
 * Describes an optimistic update to a query's result, for a call's
 * `optimistic` option, e.g.
 *
 * ```ts
 * import type PostsServer from "@/routes/api/posts/+server";
 * await command<typeof posts>("/api/posts").post({
 * 	body: post,
 * 	optimistic: [override<typeof posts>("/api/posts", (list) => [...list, post])],
 * });
 * ```
 *
 * While the call runs, `$async` getters reading the query (with the same
 * params and query) see the update applied to its last result, without a
 * request. When the call succeeds the query reloads, and when it fails the
 * update is dropped and they see the last result again.
 *
 * @param path The endpoint's route path
 * @param update Returns the query's expected result from its current one (a copy)
 * @param options The route params and query of the query to change
 */
export function override<Endpoint extends { get?: unknown }>(
	path: EndpointRoute<Endpoint>,
	update: (current: QueryData<Endpoint>) => QueryData<Endpoint>,
	...[options]: OptionsArg<OverrideOptions<Endpoint>>
): QueryOverride {
	return { key: queryKey(path, options?.params, options?.query), update };
}

/**
 * Names a query for a call's `queries` option, to reload it after the call
 * succeeds with its result in the same response, e.g.
 *
 * ```ts
 * import type PostsServer from "@/routes/api/posts/+server";
 * await command<typeof post>("/api/posts/[id]", { id }).del({
 * 	queries: [queryRef<typeof posts>("/api/posts")],
 * });
 * ```
 *
 * @param path The endpoint's route path
 * @param options The route params and query of the query, as passed to `query`
 */
export function queryRef<Endpoint extends { get?: unknown }>(
	path: EndpointRoute<Endpoint>,
	...[options]: OptionsArg<OverrideOptions<Endpoint>>
): QueryRef {
	return { key: queryKey(path, options?.params, options?.query) };
}

/**
 * Whether a query is showing optimistic updates that the server hasn't
 * confirmed yet: while their calls run, and until the query has reloaded
 * after they succeed. Read reactively, e.g. to show a "Saving…" badge.
 * Always false on the server.
 *
 * ```ts
 * const saving = isOptimistic<typeof posts>("/api/posts");
 * ```
 *
 * @param path The endpoint's route path
 * @param options The route params and query of the query
 */
export function isOptimistic<Endpoint extends { get?: unknown }>(
	path: EndpointRoute<Endpoint>,
	...[options]: OptionsArg<OverrideOptions<Endpoint>>
): boolean {
	return isQueryOptimistic(queryKey(path, options?.params, options?.query));
}

/**
 * Changes data through a `+server` endpoint's `post`, `patch`, `put` or `del`
 * handler, e.g.
 *
 * ```ts
 * import type PostsServer from "@/routes/api/posts/[id]/+server";
 * const updated = await command<typeof posts>("/api/posts/[id]", { id }).patch({ body });
 * ```
 *
 * The path must be the endpoint's route, and each body is typed by its
 * handler's schema. Objects are sent as JSON, JSON responses are parsed, and
 * failed requests (non-2xx) throw. Nothing is reloaded afterwards: call
 * `invalidate` for that.
 *
 * @param path The endpoint's route path
 * @param params The route params, required if the path has dynamic segments
 * @returns An object with one caller per command method the endpoint defines
 */
export function command<Endpoint extends object>(
	path: EndpointRoute<Endpoint>,
	...[params]: ParamsArg<EndpointRoute<Endpoint>>
): CommandCalls<Endpoint> {
	const url = callUrl(path, params as Record<string, ParamValue> | undefined);
	const calls: Record<string, (options?: CommandOptions<unknown>) => Promise<unknown>> = {};
	for (const method of ["post", "patch", "put", "del"]) {
		calls[method] = pendingCaller(`${method} ${url}`, (options?: CommandOptions<unknown>) =>
			withOverrides(options?.optimistic, async () => {
				const keys = refreshedKeys(options);
				const result = await request(
					method,
					url,
					options?.body,
					{
						...options?.init,
						headers: { ...headersRecord(options?.init?.headers), ...queriesHeaders(keys) },
					},
					options?.context,
				);
				// Named queries whose results didn't come back are reloaded
				// (and optimistic ones when their updates are released)
				for (const item of options?.queries ?? []) refreshQuery(item.key);
				return result;
			}),
		);
	}
	return calls as CommandCalls<Endpoint>;
}

/**
 * Calls a page's actions from code, as a `<Form>` submit does, e.g.
 *
 * ```ts
 * import type page from "./+page.server";
 * const result = await action<typeof page>("/posts/[id]", { id }).save({ form: { title } });
 * ```
 *
 * The path must be the page's route, and the form values are typed by the
 * action's schema. After a successful action, cached page data is cleared and
 * the current page reloads (unless `refresh: false`). A redirect from the
 * action is followed. Failures (4xx, e.g. schema issues) resolve with
 * `ok: false`; server errors (5xx) throw.
 *
 * @param path The page's route path
 * @param params The route params, required if the path has dynamic segments
 * @returns An object with one caller per action the page defines
 */
export function action<Endpoint extends object>(
	path: EndpointRoute<Endpoint>,
	...[params]: ParamsArg<EndpointRoute<Endpoint>>
): ActionCalls<Endpoint> {
	const url = pageUrl(path, params as Record<string, ParamValue> | undefined);
	// Action names aren't known at runtime, so any property is a caller
	return new Proxy({} as ActionCalls<Endpoint>, {
		// (Not `then`, or the object would look like a promise to `await`)
		get: (_, name) =>
			typeof name === "string" && name !== "then"
				? pendingCaller(`action ${url}?/${name}`, (options?: ActionOptions<unknown>) =>
						withOverrides(
							options?.optimistic,
							() => submitAction(url, name, options),
							(result) => result.ok,
						),
					)
				: undefined,
	});
}

/**
 * A page's url, with its params filled in, in the current page's locale (as
 * a form on the page posts in), and with the base path.
 */
export function pageUrl(path: string, params: Record<string, ParamValue> | undefined): string {
	let pagePath = fillRoute(path, params ?? {});
	if (client.i18n && client.locale) {
		pagePath = localizePath(pagePath, client.locale, client.i18n);
	}
	return addBaseToPath(pagePath, getBasePath());
}

/** A query's cache key: its url, query included and without the base path. */
function queryKey(path: string, params: unknown, query: unknown): string {
	return appendQuery(fillRoute(path, (params ?? {}) as Record<string, ParamValue>), query);
}

/** The queries a call reloads after it succeeds: named, and optimistically updated. */
function refreshedKeys(options?: {
	queries?: readonly QueryRef[];
	optimistic?: readonly QueryOverride[];
}): string[] {
	return [...(options?.queries ?? []), ...(options?.optimistic ?? [])].map((item) => item.key);
}

/** Fetch headers as a record, to add to. */
function headersRecord(headers: HeadersInit | undefined): Record<string, string> {
	return Object.fromEntries(new Headers(headers));
}

/**
 * Holds a call's optimistic updates while it runs, then drops them, reloading
 * the queries if it succeeded.
 */
async function withOverrides<T>(
	overrides: readonly QueryOverride[] | undefined,
	run: () => Promise<T>,
	succeeded: (result: T) => boolean = () => true,
): Promise<T> {
	const releases = (overrides ?? []).map((item) => holdOverride(item.key, item.update));
	let ok = false;
	try {
		const result = await run();
		ok = succeeded(result);
		return result;
	} finally {
		for (const release of releases) release(ok);
	}
}

/** Builds a call's url: the route filled in, with the site's base path. */
function callUrl(path: string, params: Record<string, ParamValue> | undefined): string {
	return addBaseToPath(fillRoute(path, params ?? {}), getBasePath());
}

async function submitAction(
	url: string,
	name: string,
	options: ActionOptions<unknown> = {},
): Promise<ActionResult<unknown>> {
	const target = `${url}?/${encodeURIComponent(name)}`;
	const refresh = options.refresh ?? true;
	const keys = refreshedKeys(options);
	const response = await callFetch(
		"action",
		target,
		{
			method: "POST",
			credentials: "same-origin",
			...options.init,
			body: toFormData(options.form),
			// Asks for the action's own response rather than the re-rendered page
			// a submit without javascript gets (see formSubmit)
			headers: {
				...headersRecord(options.init?.headers),
				"X-Torpor-Form-Submit": "1",
				// Ask for the page's refreshed data with the result
				...(refresh ? refreshHeaders() : {}),
				// And the queries'
				...queriesHeaders(keys),
			},
		},
		options.context,
	);
	if (response.status >= 500) {
		throw new Error(`Action ${name} at ${url} failed: ${response.status}`);
	}

	if (response.headers.has("X-Torpor-Form-Redirect")) {
		// The action redirected, and the server passed the location on
		// instead of a 3xx that fetch would follow
		const location = response.headers.get("Location") ?? "";
		clearCachedData();
		if (refresh) await redirectTo(new URL(location, document.location.href));
		return { ok: true, status: response.status, data: undefined, location };
	}

	// The action's result, with the data it refreshed when that came back too
	const refreshed = response.ok ? await readRefreshedBody(response) : undefined;
	let data: unknown = refreshed?.form;
	if (!refreshed && response.headers.get("Content-Type")?.includes("application/json")) {
		data = await response.json();
	}
	if (!response.ok) {
		return { ok: false, status: response.status, data: data as ActionFailure | undefined };
	}
	// Keep the queries' new results first, so clearing the caches leaves them
	if (refreshed) keepRefreshedQueries(refreshed);
	// The action may have changed anything, so no page's cached data can be
	// trusted any more (kept after clearing the caches, which would drop it)
	if (refresh) {
		clearCachedData();
		if (refreshed) keepRefreshedPageData(refreshed);
		await reload();
	} else {
		client.loadCache.clear();
		for (const item of options.queries ?? []) refreshQuery(item.key);
	}
	return { ok: true, status: response.status, data };
}

/** Converts an action's form option to `FormData`. */
function toFormData(form: ActionOptions<unknown>["form"]): FormData {
	if (form === undefined) return new FormData();
	if (form instanceof FormData) return form;
	if (typeof HTMLFormElement !== "undefined" && form instanceof HTMLFormElement) {
		return new FormData(form);
	}
	const data = new FormData();
	for (const [key, value] of Object.entries(form)) {
		for (const item of Array.isArray(value) ? value : [value]) {
			if (item === undefined || item === null) continue;
			if (item instanceof Blob) {
				data.append(key, item);
			} else if (item instanceof Date) {
				data.append(key, item.toISOString());
			} else {
				data.append(key, String(item));
			}
		}
	}
	return data;
}
