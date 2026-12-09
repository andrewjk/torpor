import type MiddlewareFunction from "../server/types/MiddlewareFunction";
import withHeaders, { addVary } from "./withHeaders";

export interface CorsOptions {
	/**
	 * The origins that may call: `"*"` for any (without credentials), one
	 * origin, a list, or a function that decides. Required, so that opening
	 * an api up is a choice
	 */
	origin: string | readonly string[] | ((origin: string) => boolean | Promise<boolean>);
	/** The methods allowed in preflight (default GET, HEAD, PUT, POST, DELETE, PATCH) */
	methods?: readonly string[];
	/** The request headers allowed (default: whatever the preflight asks for) */
	allowHeaders?: readonly string[];
	/** The response headers the browser may read, beyond the basic ones */
	exposeHeaders?: readonly string[];
	/** Whether cookies and auth headers may be sent (not with `origin: "*"`) */
	credentials?: boolean;
	/** Seconds the browser may cache a preflight's result */
	maxAge?: number;
}

const DEFAULT_METHODS = ["GET", "HEAD", "PUT", "POST", "DELETE", "PATCH"];

/**
 * Lets pages on other origins call the site's endpoints from the browser
 * (Cross-Origin Resource Sharing): answers preflight requests, and marks
 * responses as readable by allowed origins. Add it to `site.middleware`, as
 * preflight requests use OPTIONS, which routes don't handle.
 *
 * ```ts
 * site.middleware.push(cors({ origin: "https://app.example.com", credentials: true }));
 * ```
 */
export default function cors(options: CorsOptions): MiddlewareFunction {
	if (options.origin === "*" && options.credentials) {
		throw new Error("cors() can't allow credentials from any origin: list the origins instead.");
	}
	const allowed = async (origin: string): Promise<boolean> => {
		const rule = options.origin;
		if (rule === "*") return true;
		if (typeof rule === "function") return await rule(origin);
		return typeof rule === "string" ? rule === origin : rule.includes(origin);
	};
	const allowOrigin = (origin: string) => (options.origin === "*" ? "*" : origin);
	const common = (headers: Headers, origin: string) => {
		headers.set("Access-Control-Allow-Origin", allowOrigin(origin));
		if (options.origin !== "*") addVary(headers, "Origin");
		if (options.credentials) headers.set("Access-Control-Allow-Credentials", "true");
	};
	return {
		async enter(ev) {
			const origin = ev.request.headers.get("Origin");
			const method = ev.request.headers.get("Access-Control-Request-Method");
			if (ev.request.method !== "OPTIONS" || !origin || !method) return;
			// A preflight: answer it here, allowed or not
			const headers = new Headers();
			if (await allowed(origin)) {
				common(headers, origin);
				headers.set(
					"Access-Control-Allow-Methods",
					(options.methods ?? DEFAULT_METHODS).join(", "),
				);
				const asked = ev.request.headers.get("Access-Control-Request-Headers");
				const allowHeaders = options.allowHeaders?.join(", ") ?? asked;
				if (allowHeaders) headers.set("Access-Control-Allow-Headers", allowHeaders);
				if (!options.allowHeaders) addVary(headers, "Access-Control-Request-Headers");
				if (options.maxAge !== undefined) {
					headers.set("Access-Control-Max-Age", String(options.maxAge));
				}
			}
			return new Response(null, { status: 204, headers });
		},
		async exit(ev) {
			const origin = ev.request.headers.get("Origin");
			const response = ev.response;
			if (!origin || !response || ev.request.method === "OPTIONS") return;
			if (!(await allowed(origin))) return;
			return withHeaders(response, (headers) => {
				common(headers, origin);
				if (options.exposeHeaders?.length) {
					headers.set("Access-Control-Expose-Headers", options.exposeHeaders.join(", "));
				}
			});
		},
	};
}
