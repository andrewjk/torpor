import defineMiddleware, { type TypedMiddleware } from "../server/defineMiddleware";
import type ServerEvent from "../server/ServerEvent";
import withHeaders from "./withHeaders";

/** Times parts of a request, for the `Server-Timing` header. */
export interface Timing {
	/** Starts timing something; `end` (or the response) stops it */
	start(name: string, description?: string): void;
	end(name: string): void;
	/** Times a function, which may be async, and returns what it returns */
	measure<T>(name: string, fn: () => T | Promise<T>, description?: string): Promise<T>;
}

export interface ServerTimingOptions {
	/**
	 * Whether to send the header, which tells anyone how long parts of a
	 * request took (default true; e.g. `(ev) => isStaff(ev)` to limit it)
	 */
	enabled?: boolean | ((ev: ServerEvent) => boolean);
	/** Whether to add the whole request's time, as `total` (default true) */
	total?: boolean;
}

/**
 * Times parts of each request, as `appData.timing`, and sends the times in
 * a `Server-Timing` header, which browsers' dev tools show with the
 * request:
 *
 * ```ts
 * const posts = await event.appData.timing.measure("db", () => db.sql`select * from posts`);
 * ```
 */
export default function serverTiming(
	options: ServerTimingOptions = {},
): TypedMiddleware<{ timing: Timing }> {
	const runs = new WeakMap<object, { started: number; entries: Map<string, Entry> }>();
	type Entry = { start: number; duration?: number; description?: string };
	return defineMiddleware(
		() => {
			const entries = new Map<string, Entry>();
			const timing: Timing = {
				start(name, description) {
					entries.set(name, { start: performance.now(), description });
				},
				end(name) {
					const entry = entries.get(name);
					if (entry && entry.duration === undefined) {
						entry.duration = performance.now() - entry.start;
					}
				},
				async measure(name, fn, description) {
					timing.start(name, description);
					try {
						return await fn();
					} finally {
						timing.end(name);
					}
				},
			};
			runs.set(timing, { started: performance.now(), entries });
			return { timing };
		},
		(ev) => {
			const response = ev.response;
			const timing = ev.appData.timing as Timing | undefined;
			const run = timing && runs.get(timing);
			if (!response || !run) return;
			const enabled =
				typeof options.enabled === "function" ? options.enabled(ev) : options.enabled !== false;
			if (!enabled) return;
			const now = performance.now();
			const metrics = [...run.entries].map(([name, entry]) => {
				const duration = entry.duration ?? now - entry.start;
				const description = entry.description ? `;desc=${JSON.stringify(entry.description)}` : "";
				return `${metricName(name)}${description};dur=${duration.toFixed(1)}`;
			});
			if (options.total !== false) metrics.push(`total;dur=${(now - run.started).toFixed(1)}`);
			if (!metrics.length) return;
			return withHeaders(response, (headers) =>
				headers.append("Server-Timing", metrics.join(", ")),
			);
		},
	);
}

/** A metric name as the header allows: a token, without spaces or separators. */
function metricName(name: string): string {
	return name.replace(/[^\w!#$%&'*+.^`|~-]/g, "_") || "_";
}
