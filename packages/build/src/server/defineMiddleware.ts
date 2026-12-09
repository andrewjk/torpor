import { CLIENT_CONTEXT_HEADER } from "../dataRequest.ts";
import badRequest from "../response/badRequest.ts";
import type { StandardSchemaV1 } from "../types/StandardSchema";
import validate from "../validation/validate.ts";
import ValidationError from "../validation/ValidationError.ts";
import type ServerEvent from "./ServerEvent";
import type MiddlewareFunction from "./types/MiddlewareFunction";

declare const MIDDLEWARE_CONTEXT: unique symbol;
declare const MIDDLEWARE_FROM_CLIENT: unique symbol;

/**
 * Route middleware that adds typed data to `appData`, made with
 * `defineMiddleware`. `Context` is what it adds.
 */
export type TypedMiddleware<
	Context extends object = {},
	FromClient extends object = {},
> = MiddlewareFunction & {
	/** (Type only: what the middleware adds to `appData`.) */
	readonly [MIDDLEWARE_CONTEXT]?: Context;
	/** (Type only: what the middleware reads from the client, see `fromClient`.) */
	readonly [MIDDLEWARE_FROM_CLIENT]?: FromClient;
};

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
type ClientInput<Schema extends StandardSchemaV1> =
	StandardSchemaV1.InferInput<Schema> extends object ? StandardSchemaV1.InferInput<Schema> : {};

/** Options for `defineMiddleware`. */
export type MiddlewareOptions<Schema extends StandardSchemaV1> = {
	/**
	 * A schema for the values the middleware reads from the client, which
	 * client middleware and calls send with each call (see `clientMiddleware`
	 * in `@torpor/build/nav`). They're validated, and passed to `enter`: a
	 * request without them (a page load, or a form posted without JavaScript)
	 * passes `undefined`, and one with invalid values gets a 400. They come
	 * from the client, so they can be forged: check them as any input.
	 */
	fromClient: Schema;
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
 * With a `fromClient` schema as its first argument, it also reads values that
 * the client sends with each call, passed to `enter` as its second argument.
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
	Schema extends StandardSchemaV1,
	Result extends object | Response | void | undefined | null,
>(
	options: MiddlewareOptions<Schema>,
	enter: (
		ev: ServerEvent,
		fromClient: StandardSchemaV1.InferOutput<Schema> | undefined,
	) => Result | Promise<Result>,
	exit?: MiddlewareFunction["exit"],
): TypedMiddleware<AddedContext<Result>, ClientInput<Schema>>;
export default function defineMiddleware(
	first: MiddlewareOptions<StandardSchemaV1> | ((ev: ServerEvent) => unknown),
	second?: ((ev: ServerEvent, fromClient: unknown) => unknown) | MiddlewareFunction["exit"],
	third?: MiddlewareFunction["exit"],
): TypedMiddleware<any, any> {
	const options = typeof first === "function" ? undefined : first;
	const enter = (typeof first === "function" ? first : second) as (
		ev: ServerEvent,
		fromClient?: unknown,
	) => unknown;
	const exit = typeof first === "function" ? (second as MiddlewareFunction["exit"]) : third;
	return {
		enter: async (ev) => {
			let fromClient: unknown;
			if (options) {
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
		exit,
	};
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
