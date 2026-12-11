import { proxyDataSymbol } from "../watch/symbols";

/**
 * Copies a value for sending to a worker, replacing `$watch`'d objects (which
 * are proxies, and can't be copied with structured clone) with their data.
 *
 * Plain objects, arrays, maps and sets are copied, as they may hold watched
 * values; anything else is left for structured clone. Watched values are read
 * through their proxies, so a call made in an effect or `$async` getter is
 * re-run when the data it sends changes, as any function that read it would
 * be. A watched object's getters are computed state, and aren't copied; a
 * plain object's are read, as structured clone would.
 */
export default function toCloneable(
	value: unknown,
	seen: Map<object, unknown> = new Map(),
): unknown {
	if (value === null || typeof value !== "object") {
		return value;
	}
	const existing = seen.get(value);
	if (existing !== undefined) {
		return existing;
	}

	const data = (value as any)[proxyDataSymbol];
	const watched = data !== undefined;
	const source: object = (watched ? data.target : undefined) ?? value;

	// (Values are read from `value`, the proxy if it's watched, and the
	// structure from `source`, its data)
	if (Array.isArray(source)) {
		const list = value as unknown[];
		const copy: unknown[] = [];
		seen.set(value, copy);
		for (let i = 0; i < list.length; i++) {
			copy.push(toCloneable(list[i], seen));
		}
		return copy;
	}
	if (source instanceof Map) {
		const copy = new Map();
		seen.set(value, copy);
		for (const [key, item] of value as Map<unknown, unknown>) {
			copy.set(toCloneable(key, seen), toCloneable(item, seen));
		}
		return copy;
	}
	if (source instanceof Set) {
		const copy = new Set();
		seen.set(value, copy);
		for (const item of value as Set<unknown>) {
			copy.add(toCloneable(item, seen));
		}
		return copy;
	}
	const proto = Object.getPrototypeOf(source);
	if (proto === Object.prototype || proto === null) {
		const copy: Record<string, unknown> = {};
		seen.set(value, copy);
		for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(source))) {
			if (!descriptor.enumerable) continue;
			if ("value" in descriptor) {
				copy[key] = toCloneable((value as Record<string, unknown>)[key], seen);
			} else if (!watched && descriptor.get !== undefined) {
				copy[key] = toCloneable(descriptor.get.call(source), seen);
			}
		}
		return copy;
	}
	// Dates, typed arrays, errors and so on (a watched one's own data)
	return source;
}
