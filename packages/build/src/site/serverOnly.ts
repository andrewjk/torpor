import path from "node:path";
import type Route from "../types/Route";
import {
	HOOK_SERVER_ROUTE,
	LAYOUT_SERVER_ROUTE,
	PAGE_SERVER_ROUTE,
	type RouteType,
	SERVER_ROUTE,
} from "../types/RouteType";

/**
 * A server-only file by name: `+server.ts`, `+page.server.ts`,
 * `_hook.server.ts`, `db.server.ts`, or a bare `server.ts`. Not
 * `observer.ts`.
 */
const SERVER_FILE_NAME = /(?:^|[.+~])server\.[cm]?[jt]sx?$/;

/** Whether a route type is one whose code only runs on the server. */
export function isServerRouteType(type: RouteType): boolean {
	return (
		type === PAGE_SERVER_ROUTE ||
		type === LAYOUT_SERVER_ROUTE ||
		type === SERVER_ROUTE ||
		type === HOOK_SERVER_ROUTE
	);
}

/** Whether a file is server-only by its name (see `SERVER_FILE_NAME`). */
export function isServerFileName(file: string): boolean {
	return SERVER_FILE_NAME.test(path.basename(file));
}

/**
 * Whether a route's file is server-only: a server route type (whatever the
 * file is called, so a code route's `pageServer: "./src/posts.ts"` counts),
 * or a server file name.
 */
export function isServerRoute(route: Pick<Route, "type" | "file">): boolean {
	return isServerRouteType(route.type) || (!!route.file && isServerFileName(route.file));
}
