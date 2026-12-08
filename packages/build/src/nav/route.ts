import { addBaseToPath, getBasePath } from "../site/basePath";
import { stripGroups } from "../utils/routeSegments";
import type { ExactRouteParams, ParseRouteParams } from "../types/ParseRouteParams";

/**
 * Builds a route path in a type-safe manner, filling in dynamic segments, e.g.
 * `route("/posts/[id]", { id: 5 })` returns `/posts/5`. The params object is
 * checked for exact keys: missing or unknown params error at compile time.
 * Route groups are left out (`/(shop)/cart` returns `/cart`), as are optional
 * params with no value (`/[[lang]]/about` returns `/about` or `/en/about`).
 *
 * NOTE: The rest args conditional must stay INLINE — routing it through a type
 * alias defeats `Params` inference, and excess keys stop being checked
 * @param path The route path
 * @param params The route params, required if the path has dynamic segments
 * @returns The path with the params filled in, URI-encoded
 */
export default function route<
	Route extends string,
	Params extends ParseRouteParams<Route> = ParseRouteParams<Route>,
>(
	path: Route,
	...args: string extends Route
		? [params?: Record<string, string>]
		: keyof ParseRouteParams<Route> extends never
			? []
			: {} extends ParseRouteParams<Route>
				? [params?: Params & ExactRouteParams<Params, ParseRouteParams<Route>>]
				: [params: Params & ExactRouteParams<Params, ParseRouteParams<Route>>]
): string {
	const params = ((args as unknown[])[0] ?? {}) as Record<string, string>;
	// Links are written base-free; the router strips the base before matching
	return addBaseToPath(fillRoute(path, params), getBasePath());
}

/**
 * Fills in a route path's dynamic segments, without the site's base path.
 * @param path The route path
 * @param params The route params
 * @returns The path with the params filled in, URI-encoded
 */
export function fillRoute(path: string, params: Record<string, string | number>): string {
	const filled = stripGroups(path)
		// Optional params are filled in, or left out with their slash
		.replace(/\/\[\[([^\]]+)\]\]/g, (_, name: string) => {
			const value = params[name];
			return value === undefined || value === "" ? "" : "/" + encodeURIComponent(String(value));
		})
		.replace(/\[(\.\.\.)?([^\]]+)\]/g, (_, splat: string | undefined, name: string) => {
			const value = params[name];
			if (value === undefined) {
				throw new Error(`Missing param '${name}' for route '${path}'`);
			}
			return splat
				? String(value)
						.split("/")
						.map((segment) => encodeURIComponent(segment))
						.join("/")
				: encodeURIComponent(String(value));
		});
	return filled || "/";
}
