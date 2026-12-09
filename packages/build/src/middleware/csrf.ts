import forbidden from "../response/forbidden";
import type MiddlewareFunction from "../server/types/MiddlewareFunction";

export interface CsrfOptions {
	/**
	 * Other origins that may send requests that change things, e.g. a
	 * separate app's (`https://app.example.com`), or a function that decides.
	 * The site's own origin always may
	 */
	origins?: readonly string[] | ((origin: string) => boolean | Promise<boolean>);
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Refuses requests that change things (POST, PUT, PATCH, DELETE) when a
 * browser says they come from another site, so another site can't make a
 * signed-in user's browser call the site's endpoints (cross-site request
 * forgery). It checks the `Origin` header, or `Sec-Fetch-Site` when there's
 * no `Origin`; a request with neither (from a server, or a script) is
 * allowed, as it can't carry the user's cookies.
 *
 * Page form actions are checked like this already; this is for `+server.ts`
 * endpoints, e.g. in `site.middleware`:
 *
 * ```ts
 * site.middleware.push(csrf());
 * ```
 */
export default function csrf(options: CsrfOptions = {}): MiddlewareFunction {
	const trusted = async (origin: string): Promise<boolean> => {
		const rule = options.origins;
		if (!rule) return false;
		return typeof rule === "function" ? await rule(origin) : rule.includes(origin);
	};
	return {
		async enter(ev) {
			const request = ev.request;
			if (SAFE_METHODS.has(request.method)) return;
			const origin = request.headers.get("Origin");
			if (origin !== null) {
				let own = false;
				try {
					own = new URL(origin).origin === new URL(request.url).origin;
				} catch {
					// A malformed (or "null") Origin can't be trusted
				}
				if (own || (await trusted(origin))) return;
				return forbidden("Cross-site requests are forbidden");
			}
			// Without an Origin, the browser's own say, where it gives one
			const site = request.headers.get("Sec-Fetch-Site");
			if (site === "cross-site" || site === "same-site") {
				return forbidden("Cross-site requests are forbidden");
			}
		},
	};
}
