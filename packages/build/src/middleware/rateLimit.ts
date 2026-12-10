import type ServerEvent from "../server/ServerEvent";
import type MiddlewareFunction from "../server/types/MiddlewareFunction";
import { kv } from "../services";
import withHeaders from "./withHeaders";

export interface RateLimitOptions {
	/** The most requests each key may make in a window */
	limit: number;
	/** The window's length, in seconds (default 60) */
	window?: number;
	/**
	 * What to count requests by, e.g. the signed-in user, or the client's
	 * address where the platform gives one you can trust
	 * (`ev.request.headers.get("cf-connecting-ip")` on Cloudflare). Return
	 * undefined to not limit a request
	 */
	key: (ev: ServerEvent) => string | undefined | Promise<string | undefined>;
	/** Prefixes the kv keys, to keep separate limits apart (default `ratelimit`) */
	prefix?: string;
}

/**
 * Limits how many requests each key (a user, a client) makes in a window,
 * answering the rest with a 429. Counts are kept with `kv` from
 * `@torpor/build/services`, so they're shared where the kv driver is (Workers
 * KV, or memory on one Node process). Counting isn't atomic, so a burst can
 * get a few more requests through than the limit. Workers KV only suits
 * loose limits: it takes one write a second for a key (requests faster than
 * that go uncounted), and a count can take a minute to reach other places.
 *
 * ```ts
 * export default {
 * 	middleware: [rateLimit({ limit: 5, window: 60, key: (ev) => ev.appData.user?.id })],
 * 	post: async (event) => ok(await sendInvite(await event.json())),
 * } satisfies ServerEndPoint;
 * ```
 */
export default function rateLimit(options: RateLimitOptions): MiddlewareFunction {
	const window = options.window ?? 60;
	const prefix = options.prefix ?? "ratelimit";
	const states = new WeakMap<ServerEvent, { remaining: number; reset: number }>();
	const headers = (h: Headers, remaining: number, reset: number) => {
		h.set("RateLimit-Limit", String(options.limit));
		h.set("RateLimit-Remaining", String(Math.max(0, remaining)));
		h.set("RateLimit-Reset", String(reset));
	};
	return {
		async enter(ev) {
			const key = await options.key(ev);
			if (key === undefined) return;
			const now = Math.floor(Date.now() / 1000);
			const start = now - (now % window);
			const reset = start + window - now;
			const id = `${prefix}:${key}:${start}`;
			const count = ((await kv.get<number>(id)) ?? 0) + 1;
			if (count > options.limit) {
				const response = new Response("Too Many Requests", { status: 429 });
				headers(response.headers, 0, reset);
				response.headers.set("Retry-After", String(reset));
				return response;
			}
			try {
				await kv.set(id, count, { ttl: window });
			} catch {
				// A count that can't be stored (e.g. Workers KV refuses a second
				// write to a key within a second) goes uncounted, rather than
				// failing a request that's within the limit
			}
			states.set(ev, { remaining: options.limit - count, reset });
		},
		exit(ev) {
			const state = states.get(ev);
			if (!ev.response || !state) return;
			return withHeaders(ev.response, (h) => headers(h, state.remaining, state.reset));
		},
	};
}
