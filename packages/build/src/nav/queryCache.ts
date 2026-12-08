import { $watch } from "@torpor/view";

/**
 * A query's result, kept for its `staleTime`, or shared while it's in flight.
 */
type QueryEntry = {
	/** The request, or its result once it has settled. */
	promise: Promise<unknown>;
	/** When the result settled (`Date.now()`), or undefined while in flight. */
	settled?: number;
	/** How long to keep the settled result, in milliseconds. */
	staleTime: number;
};

/** The cached queries and their reactive versions, shared by every bundle. */
type QueryCacheState = {
	entries: Map<string, QueryEntry>;
	versions: Map<string, { value: number }>;
};

const QUERY_CACHE_SYMBOL: unique symbol = Symbol.for("torp.QueryCache");

const state: QueryCacheState =
	// @ts-ignore
	(globalThis[QUERY_CACHE_SYMBOL] ??= { entries: new Map(), versions: new Map() });

/**
 * Runs a query through the cache: a request already in flight for the same
 * url is shared, and a result is kept for `staleTime`. Reading the query also
 * subscribes the `$async` getter calling it to the url's version, so that
 * invalidating it re-runs the getter. Only on the client: on the server,
 * results would be shared between requests (and users).
 *
 * @param key The query's url, without the site's base path
 * @param staleTime How long to keep the result, in milliseconds
 * @param run Makes the request
 */
export function cachedQuery<T>(key: string, staleTime: number, run: () => Promise<T>): Promise<T> {
	if (typeof window === "undefined") return run();

	// Read the version first, so an `$async` getter calling this depends on it
	void versionOf(key).value;

	const entry = state.entries.get(key);
	if (entry && (entry.settled === undefined || Date.now() - entry.settled < entry.staleTime)) {
		return share(entry.promise) as Promise<T>;
	}

	const promise = run();
	const created: QueryEntry = { promise, staleTime };
	state.entries.set(key, created);
	promise.then(
		(value) => {
			if (state.entries.get(key) !== created) return;
			// A raw Response can only be read once, so it's never kept
			if (staleTime > 0 && !(value instanceof Response)) {
				created.settled = Date.now();
			} else {
				state.entries.delete(key);
			}
		},
		() => {
			// A failure isn't kept, so the next call tries again
			if (state.entries.get(key) === created) state.entries.delete(key);
		},
	);
	return share(promise) as Promise<T>;
}

/**
 * Drops the kept results of the queries that match, and re-runs the `$async`
 * getters that read them.
 *
 * @param matches Whether a query's url (without the base path) matches
 */
export function invalidateQueries(matches: (url: URL) => boolean): void {
	const origin = typeof document !== "undefined" ? document.location.origin : "http://localhost";
	for (const key of state.entries.keys()) {
		if (matches(new URL(key, origin))) state.entries.delete(key);
	}
	for (const [key, version] of state.versions) {
		if (matches(new URL(key, origin))) version.value++;
	}
}

/** A url's reactive version, bumped when its query is invalidated. */
function versionOf(key: string): { value: number } {
	let version = state.versions.get(key);
	if (!version) {
		version = $watch({ value: 0 });
		state.versions.set(key, version);
	}
	return version;
}

/** Gives each caller its own copy of a shared raw Response. */
function share(promise: Promise<unknown>): Promise<unknown> {
	return promise.then((value) => (value instanceof Response ? value.clone() : value));
}
