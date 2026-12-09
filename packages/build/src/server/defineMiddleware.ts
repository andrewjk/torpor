import type ServerEvent from "./ServerEvent";
import type MiddlewareFunction from "./types/MiddlewareFunction";

declare const MIDDLEWARE_CONTEXT: unique symbol;

/**
 * Route middleware that adds typed data to `appData`, made with
 * `defineMiddleware`. `Context` is what it adds.
 */
export type TypedMiddleware<Context extends object = {}> = MiddlewareFunction & {
	/** (Type only: what the middleware adds to `appData`.) */
	readonly [MIDDLEWARE_CONTEXT]?: Context;
};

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
 * @param enter Runs before the route's handler: returns what it adds, or a Response
 * @param exit Runs after the route's handler, as a middleware's `exit` does
 */
export default function defineMiddleware<
	Result extends object | Response | void | undefined | null,
>(
	enter: (ev: ServerEvent) => Result | Promise<Result>,
	exit?: MiddlewareFunction["exit"],
): TypedMiddleware<AddedContext<Result>> {
	return {
		enter: async (ev) => {
			const result = await enter(ev);
			if (result instanceof Response) return result;
			if (result && typeof result === "object") Object.assign(ev.appData, result);
		},
		exit,
	};
}
