import type ServerEvent from "./ServerEvent";
import type MiddlewareFunction from "./types/MiddlewareFunction";

/** The middleware each request has run (or will run), for `withRequirements`. */
const scheduled = new WeakMap<ServerEvent, Set<MiddlewareFunction>>();

/**
 * A list of middleware with what each requires (`requires`) put before it,
 * leaving out required middleware that has already run for the request, or
 * comes earlier in the list. Listed middleware always runs, as before.
 */
export default function withRequirements<T extends MiddlewareFunction>(
	ev: ServerEvent,
	list: readonly T[],
): T[] {
	if (!list.some((middleware) => middleware?.requires?.length)) {
		for (const middleware of list) record(ev, middleware);
		return [...list];
	}
	const result: T[] = [];
	const visiting = new Set<MiddlewareFunction>();
	const add = (middleware: MiddlewareFunction, required: boolean) => {
		if (required && scheduledFor(ev).has(middleware)) return;
		if (visiting.has(middleware)) {
			throw new Error("Middleware can't require each other in a loop.");
		}
		visiting.add(middleware);
		for (const requirement of middleware.requires ?? []) add(requirement, true);
		visiting.delete(middleware);
		record(ev, middleware);
		result.push(middleware as T);
	};
	for (const middleware of list) add(middleware, false);
	return result;
}

function scheduledFor(ev: ServerEvent): Set<MiddlewareFunction> {
	let set = scheduled.get(ev);
	if (!set) scheduled.set(ev, (set = new Set()));
	return set;
}

function record(ev: ServerEvent, middleware: MiddlewareFunction): void {
	if (middleware) scheduledFor(ev).add(middleware);
}
