import { CLIENT_CONTEXT_HEADER, SERVER_CONTEXT_HEADER } from "../dataRequest.ts";
import badRequest from "../response/badRequest.ts";
import type { AppDataOf } from "../types/AppData";
import type { StandardSchemaV1 } from "../types/StandardSchema";
import validate from "../validation/validate.ts";
import ValidationError from "../validation/ValidationError.ts";
import type ServerEvent from "./ServerEvent";
import type MiddlewareFunction from "./types/MiddlewareFunction";

declare const MIDDLEWARE_CONTEXT: unique symbol;
declare const MIDDLEWARE_FROM_CLIENT: unique symbol;
declare const MIDDLEWARE_TO_CLIENT: unique symbol;

/**
 * Route middleware that adds typed data to `appData`, made with
 * `defineMiddleware`. `Context` is what it adds.
 */
export type TypedMiddleware<
	Context extends object = {},
	FromClient extends object = {},
	ToClient extends object = {},
> = MiddlewareFunction & {
	/** (Type only: what the middleware adds to `appData`.) */
	readonly [MIDDLEWARE_CONTEXT]?: Context;
	/** (Type only: what the middleware reads from the client, see `fromClient`.) */
	readonly [MIDDLEWARE_FROM_CLIENT]?: FromClient;
	/** (Type only: what the middleware sends to the client, see `toClient`.) */
	readonly [MIDDLEWARE_TO_CLIENT]?: ToClient;
};

/**
 * What a typed middleware (or a list of them) sends to the client: what
 * their `toClient` functions return, which client middleware reads (see
 * `clientMiddleware` in `@torpor/build/nav`).
 */
export type MiddlewareToClient<Middleware> = 0 extends 1 & Middleware
	? Record<string, unknown>
	: Middleware extends readonly unknown[]
		? Middleware extends readonly [infer First, ...infer Rest]
			? MiddlewareToClient<First> & MiddlewareToClient<Rest>
			: {}
		: Middleware extends TypedMiddleware<any, any, infer ToClient>
			? ToClient
			: {};

/**
 * What a typed middleware (or a list of them) reads from the client: the
 * input of their `fromClient` schemas, which client middleware and calls
 * send (see `clientMiddleware` in `@torpor/build/nav`).
 */
export type MiddlewareFromClient<Middleware> = 0 extends 1 & Middleware
	? Record<string, unknown>
	: Middleware extends readonly unknown[]
		? Middleware extends readonly [infer First, ...infer Rest]
			? MiddlewareFromClient<First> & MiddlewareFromClient<Rest>
			: {}
		: Middleware extends TypedMiddleware<any, infer FromClient>
			? FromClient
			: {};

/** What a list of typed middleware adds to `appData`, together. */
export type MiddlewareContext<Middleware extends readonly unknown[]> = 0 extends 1 & Middleware
	? any
	: Middleware extends readonly [infer First, ...infer Rest]
		? (First extends TypedMiddleware<infer Context> ? Context : {}) & MiddlewareContext<Rest>
		: {};

/** What an enter function adds to `appData`: its result, when that's an object. */
type AddedContext<Result> = [Exclude<Awaited<Result>, Response | void | undefined | null>] extends [
	never,
]
	? {}
	: Exclude<Awaited<Result>, Response | void | undefined | null>;

/** What a `fromClient` schema reads: its input, when that's an object. */
type ClientInput<Schema> = Schema extends StandardSchemaV1
	? StandardSchemaV1.InferInput<Schema> extends object
		? StandardSchemaV1.InferInput<Schema>
		: {}
	: {};

/** What a `fromClient` schema passes to `enter`: its output, or undefined. */
type ClientOutput<Schema> = Schema extends StandardSchemaV1
	? StandardSchemaV1.InferOutput<Schema> | undefined
	: undefined;

/** A server event whose `appData` has what a list of typed middleware added. */
export type MiddlewareEvent<Requires extends readonly unknown[]> = ServerEvent & {
	appData: AppDataOf<MiddlewareContext<Requires>>;
};

/** Options for `defineMiddleware`. */
export type MiddlewareOptions<
	Schema extends StandardSchemaV1 | undefined = undefined,
	ToClient extends object = {},
	Requires extends readonly TypedMiddleware<any, any, any>[] = [],
> = {
	/**
	 * Middleware this one builds on, e.g. an auth middleware that reads the
	 * database handle a db middleware adds. They run before it, unless they
	 * have already run for the request, and what they add to `appData` is
	 * typed in its `enter`, and for the routes that use it.
	 */
	requires?: Requires;
	/**
	 * A schema for the values the middleware reads from the client, which
	 * client middleware and calls send with each call (see `clientMiddleware`
	 * in `@torpor/build/nav`). They're validated, and passed to `enter`: a
	 * request without them (a page load, or a form posted without JavaScript)
	 * passes `undefined`, and one with invalid values gets a 400. They come
	 * from the client, so they can be forged: check them as any input.
	 */
	fromClient?: Schema;
	/**
	 * Returns values to send back to the client with the response, which
	 * client middleware reads after the call (see `clientMiddleware` in
	 * `@torpor/build/nav`). It runs after the route's handler, unless a
	 * middleware short-circuited the request; return undefined to send
	 * nothing. The values are sent as JSON in a response header, so keep
	 * them small, and don't send anything the user shouldn't see.
	 */
	toClient?: (ev: ServerEvent) => ToClient | undefined | Promise<ToClient | undefined>;
};

/**
 * Makes route middleware whose `enter` function returns what it adds to
 * `appData`, so that the routes using it can type it, e.g.
 *
 * ```ts
 * export const auth = defineMiddleware(async (ev) => {
 * 	const user = await getUser(ev);
 * 	if (!user) return seeOther("/login");
 * 	return { user };
 * });
 *
 * export default {
 * 	middleware: [auth],
 * 	get: async (event) => ok(event.appData.user.name),
 * } satisfies ServerEndPoint<"/api/me", {}, [typeof auth]>;
 * ```
 *
 * The object `enter` returns is merged into `appData`; a Response
 * short-circuits the request, as from any middleware. A route that names the
 * middleware in its type must list it first in its `middleware`, in the same
 * order.
 *
 * With options as its first argument, it can build on other middleware
 * (`requires`, whose additions its `enter` can read), read values that the
 * client sends with each call (a `fromClient` schema, passed to `enter` as its
 * second argument), and send values back (a `toClient` function):
 *
 * ```ts
 * export const db = defineMiddleware(() => ({ db: connect() }));
 * export const auth = defineMiddleware({ requires: [db] }, async (ev) => {
 * 	const user = await findUser(ev.appData.db, ev.cookies.get("session"));
 * 	return user ? { user } : seeOther("/login");
 * });
 * ```
 *
 * @param enter Runs before the route's handler: returns what it adds, or a Response
 * @param exit Runs after the route's handler, as a middleware's `exit` does
 */
export default function defineMiddleware<
	Result extends object | Response | void | undefined | null,
>(
	enter: (ev: ServerEvent) => Result | Promise<Result>,
	exit?: MiddlewareFunction["exit"],
): TypedMiddleware<AddedContext<Result>>;
export default function defineMiddleware<
	Result extends object | Response | void | undefined | null,
	Schema extends StandardSchemaV1 | undefined = undefined,
	ToClient extends object = {},
	const Requires extends readonly TypedMiddleware<any, any, any>[] = [],
>(
	options: MiddlewareOptions<Schema, ToClient, Requires>,
	enter: (
		ev: MiddlewareEvent<Requires>,
		fromClient: ClientOutput<Schema>,
	) => Result | Promise<Result>,
	exit?: MiddlewareFunction["exit"],
): TypedMiddleware<
	MiddlewareContext<Requires> & AddedContext<Result>,
	MiddlewareFromClient<Requires> & ClientInput<Schema>,
	MiddlewareToClient<Requires> & ToClient
>;
export default function defineMiddleware(
	first:
		| MiddlewareOptions<StandardSchemaV1 | undefined, object, readonly TypedMiddleware<any>[]>
		| ((ev: ServerEvent) => unknown),
	second?: ((ev: ServerEvent, fromClient: unknown) => unknown) | MiddlewareFunction["exit"],
	third?: MiddlewareFunction["exit"],
): TypedMiddleware<any, any, any> {
	const options = typeof first === "function" ? undefined : first;
	const enter = (typeof first === "function" ? first : second) as (
		ev: ServerEvent,
		fromClient?: unknown,
	) => unknown;
	const exit = typeof first === "function" ? (second as MiddlewareFunction["exit"]) : third;
	const toClient = options?.toClient;
	return {
		requires: options?.requires,
		enter: async (ev) => {
			let fromClient: unknown;
			if (options?.fromClient) {
				const sent = readClientContext(ev);
				if (sent === null) return badRequest("Invalid client context");
				if (sent !== undefined) {
					try {
						fromClient = await validate(options.fromClient, sent);
					} catch (error) {
						if (error instanceof ValidationError) {
							return badRequest("Invalid client context");
						}
						throw error;
					}
				}
			}
			const result = await enter(ev, fromClient);
			if (result instanceof Response) return result;
			if (result && typeof result === "object") Object.assign(ev.appData, result);
		},
		exit: !toClient
			? exit
			: async (ev) => {
					const response = exit ? await exit(ev) : undefined;
					const values = await toClient(ev);
					if (values) sendToClient(ev, values);
					return response;
				},
	};
}

/** The values each request sends to the client, from all its middleware. */
const sentToClient = new WeakMap<ServerEvent, Record<string, unknown>>();

/** Adds values to send to the client, in a header (see `SERVER_CONTEXT_HEADER`). */
function sendToClient(ev: ServerEvent, values: object): void {
	const sent = { ...sentToClient.get(ev), ...values };
	sentToClient.set(ev, sent);
	ev.headers.set(SERVER_CONTEXT_HEADER, encodeURIComponent(JSON.stringify(sent)));
}

/**
 * The values the client sent with a call (see `CLIENT_CONTEXT_HEADER`):
 * undefined when it sent none, or null when they can't be read.
 */
function readClientContext(ev: ServerEvent): Record<string, unknown> | null | undefined {
	const header = ev.request.headers.get(CLIENT_CONTEXT_HEADER);
	if (header === null) return undefined;
	try {
		const value: unknown = JSON.parse(decodeURIComponent(header));
		return value && typeof value === "object" && !Array.isArray(value)
			? (value as Record<string, unknown>)
			: null;
	} catch {
		return null;
	}
}
