import type { ApiQueryFor, ApiResult } from "./api";
import { actionForms } from "./actionForm";
import type { ActionForms } from "./actionForm";
import { action, command, isOptimistic, override, pageUrl, query, queryRef } from "./serverCalls";
import type {
	ActionCalls,
	CommandCalls,
	EndpointRoute,
	OptionsArg,
	ParamValue,
	ParamsArg,
	QueryData,
	QueryOptions,
	QueryOverride,
	QueryRef,
} from "./serverCalls";

/** The query params that name one of an endpoint's queries. */
export type RemoteQueryOptions<Endpoint extends object> = {
	/** The query params, typed by the endpoint's `get` schema when it has one. */
	query?: ApiQueryFor<Endpoint, "get">;
};

/** Options for a remote `get`: the query, and how it's cached and sent. */
export type RemoteGetOptions<Endpoint extends object> = Omit<QueryOptions<Endpoint>, "params">;

/** What a remote endpoint with a `get` handler can do with its query. */
export type RemoteQueries<Endpoint extends { get?: unknown }> = {
	/**
	 * Reads the endpoint's `get` handler, through the query cache: calls for
	 * the same url share a request in flight, and its result for `staleTime`.
	 * An `$async` getter that calls it re-runs when the url is invalidated,
	 * and after a successful action.
	 */
	get(
		...[options]: OptionsArg<RemoteGetOptions<Endpoint>>
	): Promise<ApiResult<NonNullable<Endpoint["get"]>>>;
	/** Names the query, for a call's `queries` option (see `queryRef`). */
	ref(options?: RemoteQueryOptions<Endpoint>): QueryRef;
	/**
	 * Describes an optimistic update to the query's result, for a call's
	 * `optimistic` option (see `override`).
	 */
	override(
		update: (current: QueryData<Endpoint>) => QueryData<Endpoint>,
		options?: RemoteQueryOptions<Endpoint>,
	): QueryOverride;
	/**
	 * Whether the query is showing optimistic updates that the server hasn't
	 * confirmed yet, read reactively (see `isOptimistic`).
	 */
	isOptimistic(options?: RemoteQueryOptions<Endpoint>): boolean;
};

/** What a remote page can do: call its actions, and make typed forms for them. */
export type RemoteActions<Endpoint extends object> = {
	/** One caller per action the page defines (see `action`). */
	readonly actions: ActionCalls<Endpoint>;
	/** A typed form per action the page defines (see `actionForms`). */
	readonly forms: ActionForms<Endpoint>;
};

/**
 * The calls `remote` makes for an endpoint: `get` and its query helpers when
 * it has a `get` handler, one caller per command method it defines, and its
 * actions and forms when it's a page.
 */
export type Remote<Endpoint extends object> =
	IsAny<Endpoint> extends true ? any : TypedRemote<Endpoint>;

/** Whether a type is `any` (which is both something and never, when distributed). */
type IsAny<Type> = boolean extends (Type extends never ? true : false) ? true : false;

type TypedRemote<Endpoint extends object> = (Endpoint extends { get?: infer Get }
	? NonNullable<Get> extends (event: any) => any
		? RemoteQueries<Endpoint & { get?: unknown }>
		: {}
	: {}) &
	CommandCalls<Endpoint> &
	(Endpoint extends { actions?: infer Actions }
		? [NonNullable<Actions>] extends [never]
			? {}
			: RemoteActions<Endpoint>
		: {});

/**
 * Typed calls for a `+server` endpoint or a `+page.server` file, by its type
 * and route, e.g.
 *
 * ```ts
 * import type PostsServer from "@/routes/api/posts/[id]/+server";
 * const post = remote<typeof PostsServer>("/api/posts/[id]", { id });
 * const data = await post.get();
 * await post.patch({ body, optimistic: [post.override((p) => ({ ...p, ...body }))] });
 *
 * import type PostsPageServer from "./+page.server";
 * const edit = remote<typeof PostsPageServer>("/posts/[id]", { id });
 * await edit.actions.save({ form });
 * ```
 *
 * The file comes in as a type-only import, so no server code reaches the
 * client. The path must be the file's route, read from its annotation
 * (`satisfies ServerEndPoint<"/api/posts/[id]">`), so it autocompletes, and
 * the params are typed by it. Bodies, queries and form values are typed by
 * the handlers' schemas, and results by their responses.
 *
 * `get` is a query, cached as `query` is; `post`, `patch`, `put` and `del`
 * are commands, as `command` makes; `actions` calls a page's actions as
 * `action` does, and `forms` makes typed forms for them as `actionForms`
 * does.
 *
 * @param path The file's route path
 * @param params The route params, required if the path has dynamic segments
 */
export function remote<Endpoint extends object>(
	path: EndpointRoute<Endpoint>,
	...[params]: ParamsArg<EndpointRoute<Endpoint>>
): Remote<Endpoint> {
	const routeParams = params as Record<string, ParamValue> | undefined;
	// (The typed functions take the route's own params, which this has already checked)
	const at = (options?: { query?: unknown }): any => ({ ...options, params: routeParams });
	const untyped = path as any;
	let commands: Record<string, unknown> | undefined;
	let actions: unknown;
	let forms: unknown;
	const calls = {
		get: (options?: object) => query<any>(untyped, at(options)),
		ref: (options?: { query?: unknown }) => queryRef<any>(untyped, at(options)),
		override: (update: (current: any) => any, options?: { query?: unknown }) =>
			override<any>(untyped, update, at(options)),
		isOptimistic: (options?: { query?: unknown }) => isOptimistic<any>(untyped, at(options)),
		get actions() {
			return (actions ??= action<any>(untyped, routeParams));
		},
		get forms() {
			return (forms ??= actionForms(pageUrl(path, routeParams)));
		},
	};
	// Commands are made once, so that their `pending` counts are shared
	for (const method of ["post", "patch", "put", "del"] as const) {
		Object.defineProperty(calls, method, {
			enumerable: true,
			get: () => (commands ??= command<any>(untyped, routeParams))[method],
		});
	}
	return calls as unknown as Remote<Endpoint>;
}
