import { ERROR_ROUTE } from "../types/RouteType";
import { urlPatterns } from "../utils/routeSegments";
import type Router from "./Router";

/**
 * Finds the path of the nearest error route for a request path: the error
 * route whose base (its path with the `/_error` suffix stripped) is the
 * longest prefix of the request path. E.g. an error route added with
 * `addRoute("/admin", { error })` handles `/admin/nope`, while everything
 * else falls back to the root `/_error`.
 *
 * Returns undefined when the site has no matching error route.
 */
export default function findErrorRoute(router: Router, path: string): string | undefined {
	let best: { path: string; length: number; idLength: number } | undefined = undefined;
	for (const route of router.routes) {
		if (route.handler.type !== ERROR_ROUTE) continue;
		// Route groups don't add to the url, and an optional param may be
		// left out, so `/(admin)/[[lang]]/_error` handles everything under `/`
		const id = route.handler.path.replace(/\/_error$/, "");
		for (const pattern of urlPatterns(id)) {
			const base = pattern === "/" ? "" : pattern;
			const matches = base === "" || path === base || path.startsWith(base + "/");
			// On a tie, the shorter id wins, e.g. `/_error` over `/(admin)/_error`
			if (
				matches &&
				(best === undefined ||
					base.length > best.length ||
					(base.length === best.length && id.length < best.idLength))
			) {
				best = { path: route.handler.path, length: base.length, idLength: id.length };
			}
		}
	}
	return best?.path;
}
