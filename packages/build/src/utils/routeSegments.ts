/**
 * Helpers for the special segments of route paths:
 *
 * - `(name)` is a route group. It groups routes (e.g. to share a layout)
 *   without adding to the url, so `/(marketing)/about` is served at `/about`
 * - `[[name]]` is an optional param. It matches one path segment or none, so
 *   `/[[lang]]/about` is served at both `/about` and `/en/about`
 *
 * A route's path (its id) keeps these segments, so that layouts, hooks and
 * server endpoints can be found from its location. They're only removed or
 * expanded when matching urls and building them.
 */

/** Whether a path segment is a route group, e.g. `(marketing)`. */
export function isGroupSegment(segment: string): boolean {
	return segment.length > 2 && segment.startsWith("(") && segment.endsWith(")");
}

/** Whether a path segment is an optional param, e.g. `[[lang]]`. */
export function isOptionalSegment(segment: string): boolean {
	return segment.length > 4 && segment.startsWith("[[") && segment.endsWith("]]");
}

/**
 * Removes the route groups from a route path: `/(marketing)/about` becomes
 * `/about`, and `/(marketing)` becomes `/`.
 */
export function stripGroups(path: string): string {
	if (!path.includes("(")) return path;
	const stripped = path
		.split("/")
		.filter((segment) => !isGroupSegment(segment))
		.join("/");
	return stripped === "" ? "/" : stripped;
}

/**
 * Expands the optional params in a route path into every path it can match,
 * shortest first: `/[[lang]]/about` becomes `["/about", "/[lang]/about"]`.
 */
export function expandOptional(path: string): string[] {
	if (!path.includes("[[")) return [path];
	let results: string[][] = [[]];
	for (const segment of path.split("/")) {
		if (isOptionalSegment(segment)) {
			const name = segment.slice(2, -2);
			if (name.startsWith("...")) {
				throw new Error(
					`Optional splats aren't supported, since '[...${name.slice(3)}]' can't be empty either way: ${path}`,
				);
			}
			results = results.flatMap((r) => [r, [...r, `[${name}]`]]);
		} else {
			for (const r of results) r.push(segment);
		}
	}
	return results.map((r) => r.join("/") || "/");
}

/**
 * The url patterns a route path is served at: its groups removed and its
 * optional params expanded.
 */
export function urlPatterns(path: string): string[] {
	return expandOptional(stripGroups(path));
}
