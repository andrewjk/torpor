import { readFileSync } from "node:fs";
import path from "node:path";
import { PAGE_ROUTE } from "../types/RouteType";

/** A page endpoint's `render: "server"` flag, as written in its source. */
const RENDER_SERVER_RE = /\brender\s*:\s*["'`]server["'`]/;

/**
 * Whether a page route renders on the server only (`render: "server"` on its
 * endpoint). It's read from the endpoint's source, so that the client build
 * can leave the page's module out without importing it.
 */
export default function isServerPage(
	root: string,
	route: { type: number; file?: string; endPoint?: unknown },
): boolean {
	if (route.type !== PAGE_ROUTE) return false;
	if (!route.file) {
		return (route.endPoint as { render?: unknown } | undefined)?.render === "server";
	}
	// A .torp file is a component, which has no endpoint options
	if (route.file.endsWith(".torp")) return false;
	try {
		return RENDER_SERVER_RE.test(readFileSync(path.join(root, route.file), "utf8"));
	} catch {
		return false;
	}
}
