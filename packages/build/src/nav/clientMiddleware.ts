import { CLIENT_CONTEXT_HEADER } from "../dataRequest.ts";
import type { MiddlewareFromClient } from "../server/defineMiddleware";

/** The kinds of client call that client middleware runs around. */
export type ClientCallKind = "query" | "batch" | "command" | "action" | "form";

/** A client call, as client middleware sees it before it's sent. */
export type ClientCall<Context extends object = Record<string, unknown>> = {
	/** What made the call. */
	readonly kind: ClientCallKind;
	/** The url it's sent to. */
	url: string;
	/** Its HTTP method. */
	readonly method: string;
	/** Its request headers, which middleware can add to. */
	headers: Headers;
	/**
	 * The values it sends for the server's middleware (their `fromClient`
	 * schemas), which middleware can add to.
	 */
	context: Partial<Context> & Record<string, unknown>;
};

/**
 * Client middleware: runs around each client call, before it's sent, and can
 * read or replace its response.
 */
export type ClientMiddleware<Context extends object = Record<string, unknown>> = (
	call: ClientCall<Context>,
	next: () => Promise<Response>,
) => Response | Promise<Response>;

/** The registered client middleware, shared by every bundle. */
const CLIENT_MIDDLEWARE_SYMBOL: unique symbol = Symbol.for("torp.ClientMiddleware");

const registered: ClientMiddleware<any>[] =
	// @ts-ignore
	(globalThis[CLIENT_MIDDLEWARE_SYMBOL] ??= []);

/**
 * Makes client middleware, which runs around every client call (`query`,
 * `command`, `action` and `<Form>` submits) in the browser once it's
 * registered with `useClientMiddleware`. Type it with the server middleware
 * it sends values for, imported as a type, so no server code reaches the
 * client:
 *
 * ```ts
 * import type { auth } from "./middleware";
 *
 * export const sendToken = clientMiddleware<typeof auth>((call, next) => {
 * 	call.context.token = getToken();
 * 	return next();
 * });
 * ```
 *
 * It can also add headers, retry, or react to the response, e.g. a 401.
 *
 * @param middleware Runs before the call is sent: calls `next` to send it
 */
export function clientMiddleware<Server = unknown>(
	middleware: ClientMiddleware<ClientContextOf<Server>>,
): ClientMiddleware<ClientContextOf<Server>> {
	return middleware;
}

/** The values a server middleware (or a list of them) reads from the client. */
export type ClientContextOf<Server> = unknown extends Server
	? Record<string, unknown>
	: MiddlewareFromClient<Server>;

/**
 * Registers client middleware, to run around every client call in the
 * browser, in the order registered. Registering the same middleware again
 * does nothing. Call it once, e.g. at the top of the root layout's module.
 *
 * @param middleware The client middleware to run
 */
export function useClientMiddleware(...middleware: ClientMiddleware<any>[]): void {
	for (const item of middleware) {
		if (!registered.includes(item)) registered.push(item);
	}
}

/**
 * Sends a client call through the registered client middleware (only in the
 * browser), with the values for the server's middleware in a header (see
 * `CLIENT_CONTEXT_HEADER`).
 *
 * @param kind What made the call
 * @param url The url to send it to
 * @param init Its fetch options
 * @param context The values it sends for the server's middleware
 */
export function callFetch(
	kind: ClientCallKind,
	url: string,
	init: RequestInit,
	context?: Record<string, unknown>,
): Promise<Response> {
	const chain = typeof window === "undefined" ? [] : registered;
	// Nothing to add, so the call goes as it is
	if (chain.length === 0 && (!context || Object.keys(context).length === 0)) {
		return fetch(url, init);
	}

	const call: ClientCall = {
		kind,
		url,
		method: (init.method ?? "GET").toUpperCase(),
		headers: new Headers(init.headers),
		context: { ...context },
	};
	const send = (): Promise<Response> => {
		const headers = new Headers(call.headers);
		if (Object.keys(call.context).length > 0) {
			headers.set(CLIENT_CONTEXT_HEADER, encodeURIComponent(JSON.stringify(call.context)));
		}
		return fetch(call.url, { ...init, headers });
	};
	const run = async (index: number): Promise<Response> =>
		index < chain.length ? await chain[index](call, () => run(index + 1)) : await send();
	return run(0);
}
