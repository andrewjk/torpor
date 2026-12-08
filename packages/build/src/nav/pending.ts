import { $watch } from "@torpor/view";

/** The number of calls in flight per key, shared by every bundle. */
const PENDING_SYMBOL: unique symbol = Symbol.for("torp.Pending");

const counts: Map<string, { value: number }> =
	// @ts-ignore
	(globalThis[PENDING_SYMBOL] ??= new Map());

/** A key's reactive count of calls in flight. */
function countOf(key: string): { value: number } {
	let count = counts.get(key);
	if (!count) {
		count = $watch({ value: 0 });
		counts.set(key, count);
	}
	return count;
}

/** The number of calls in flight for a key, read reactively. */
export function pendingCount(key: string): number {
	return countOf(key).value;
}

/** Counts a call as in flight until it settles. */
export async function trackPending<T>(key: string, run: () => Promise<T>): Promise<T> {
	const count = countOf(key);
	count.value++;
	try {
		return await run();
	} finally {
		count.value--;
	}
}

/**
 * Makes a caller that counts its calls in flight, with a reactive `pending`
 * property for showing that they're running.
 */
export function pendingCaller<Args extends unknown[], T>(
	key: string,
	run: (...args: Args) => Promise<T>,
): ((...args: Args) => Promise<T>) & { readonly pending: number } {
	const caller = (...args: Args) => trackPending(key, () => run(...args));
	Object.defineProperty(caller, "pending", { get: () => pendingCount(key) });
	return caller as ((...args: Args) => Promise<T>) & { readonly pending: number };
}
