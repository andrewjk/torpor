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
	/**
	 * Whether the result just came back with a call that changed it (see
	 * `pushQuery`), so it's fresh until the current task ends.
	 */
	pushed?: boolean;
};

/** An optimistic change to a query's result, applied while it's held. */
type QueryUpdate = (current: any) => unknown;

/** The cached queries and their reactive versions, shared by every bundle. */
type QueryCacheState = {
	entries: Map<string, QueryEntry>;
	versions: Map<string, { value: number }>;
	/** Each query's last result, which optimistic updates start from. */
	last: Map<string, unknown>;
	/** The optimistic updates held for each query, applied in order. */
	overrides: Map<string, QueryUpdate[]>;
	/**
	 * Each query's reactive count of unconfirmed optimistic updates: held, or
	 * waiting for the reload after their call succeeded.
	 */
	unconfirmed: Map<string, { value: number }>;
	/** How each query was last run, so it can be reloaded after an update. */
	runs: Map<string, { run: () => Promise<unknown>; staleTime: number }>;
};

const QUERY_CACHE_SYMBOL: unique symbol = Symbol.for("torp.QueryCache");

const state: QueryCacheState =
	// @ts-ignore
	(globalThis[QUERY_CACHE_SYMBOL] ??= {
		entries: new Map(),
		versions: new Map(),
		last: new Map(),
		overrides: new Map(),
		unconfirmed: new Map(),
		runs: new Map(),
	});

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
	state.runs.set(key, { run, staleTime });

	// Read the version first, so an `$async` getter calling this depends on it
	void versionOf(key).value;

	// While an optimistic update is held, readers see it applied to the last
	// result, without asking the server again
	const updates = state.overrides.get(key);
	if (updates?.length) {
		const base = state.last.has(key)
			? Promise.resolve(copy(state.last.get(key)))
			: (fetchQuery(key, staleTime, run) as Promise<unknown>);
		return base.then((value) =>
			updates.reduce((current, update) => update(current), value),
		) as Promise<T>;
	}

	return fetchQuery(key, staleTime, run);
}

/** Runs a query through the cache, without any optimistic updates. */
function fetchQuery<T>(key: string, staleTime: number, run: () => Promise<T>): Promise<T> {
	const entry = state.entries.get(key);
	if (entry && (entry.settled === undefined || Date.now() - entry.settled < entry.staleTime)) {
		return share(entry.promise) as Promise<T>;
	}

	const promise = run();
	const created: QueryEntry = { promise, staleTime };
	state.entries.set(key, created);
	promise.then(
		(value) => {
			if (!(value instanceof Response)) state.last.set(key, value);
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
	for (const [key, entry] of state.entries) {
		// A result that just came back with a call is fresh, so it's kept
		if (entry.pushed) continue;
		if (matches(new URL(key, origin))) state.entries.delete(key);
	}
	for (const [key, version] of state.versions) {
		if (state.entries.get(key)?.pushed) continue;
		if (matches(new URL(key, origin))) version.value++;
	}
}

/**
 * Keeps a query's result that came back with the call that changed it, and
 * re-runs the `$async` getters that read it, so they don't ask again. The
 * result is kept for the query's `staleTime`, and is shared by the getters
 * that re-run now when it has none. While an optimistic update is held for
 * the query, the getters re-run when it's released instead.
 *
 * @param key The query's url, without the site's base path
 * @param value The query's result
 */
export function pushQuery(key: string, value: unknown): void {
	if (typeof window === "undefined") return;
	state.last.set(key, value);
	const staleTime = state.runs.get(key)?.staleTime ?? 0;
	const entry: QueryEntry = {
		promise: Promise.resolve(value),
		// Without a staleTime it's shared like a request in flight, until the
		// current task ends
		settled: staleTime > 0 ? Date.now() : undefined,
		staleTime,
		pushed: true,
	};
	state.entries.set(key, entry);
	setTimeout(() => {
		entry.pushed = false;
		if (staleTime === 0 && state.entries.get(key) === entry) state.entries.delete(key);
	}, 0);
	// (An update held now would be applied to the new result, which has it)
	if (!state.overrides.has(key)) versionOf(key).value++;
}

/**
 * Reloads a query that a call changed, re-running the `$async` getters that
 * read it, unless its new result came back with the call.
 *
 * @param key The query's url, without the site's base path
 */
export function refreshQuery(key: string): void {
	if (typeof window === "undefined" || state.entries.get(key)?.pushed) return;
	state.entries.delete(key);
	versionOf(key).value++;
}

/**
 * Holds an optimistic update to a query's result, re-running the `$async`
 * getters that read it. Returns a function that drops the update and re-runs
 * them again: with `refetch`, the query reloads, and the getters share that
 * request (keeping the optimistic value on screen meanwhile).
 *
 * @param key The query's url, without the site's base path
 * @param update Returns the query's expected result from its current one
 */
export function holdOverride(key: string, update: QueryUpdate): (refetch: boolean) => void {
	if (typeof window === "undefined") return () => {};
	let updates = state.overrides.get(key);
	if (!updates) {
		updates = [];
		state.overrides.set(key, updates);
	}
	updates.push(update);
	unconfirmedOf(key).value++;
	versionOf(key).value++;
	return (refetch) => {
		const held = state.overrides.get(key);
		const index = held?.indexOf(update) ?? -1;
		if (index === -1) return;
		held!.splice(index, 1);
		if (held!.length === 0) state.overrides.delete(key);
		const last = state.runs.get(key);
		if (refetch && state.entries.get(key)?.pushed) {
			// Its new result came back with the call
			unconfirmedOf(key).value--;
		} else if (refetch && last) {
			// Reload before re-running the getters, so they share the request
			state.entries.delete(key);
			const confirm = () => {
				unconfirmedOf(key).value--;
				// Updates still held were applied to the old result, so apply
				// them to the new one
				if (state.overrides.has(key)) versionOf(key).value++;
			};
			fetchQuery(key, last.staleTime, last.run).then(confirm, confirm);
		} else {
			unconfirmedOf(key).value--;
		}
		versionOf(key).value++;
	};
}

/**
 * Whether a query has optimistic updates that aren't confirmed yet: held while
 * their call runs, or waiting for the reload after it succeeded. Read
 * reactively.
 *
 * @param key The query's url, without the site's base path
 */
export function isQueryOptimistic(key: string): boolean {
	if (typeof window === "undefined") return false;
	return unconfirmedOf(key).value > 0;
}

/** A query's reactive count of unconfirmed optimistic updates. */
function unconfirmedOf(key: string): { value: number } {
	let count = state.unconfirmed.get(key);
	if (!count) {
		count = $watch({ value: 0 });
		state.unconfirmed.set(key, count);
	}
	return count;
}

/** A copy of a kept result, so an update can't change the original. */
function copy(value: unknown): unknown {
	try {
		return structuredClone(value);
	} catch {
		return value;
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
