import {
	DATA_REUSE_HEADER,
	QUERIES_HEADER,
	REFRESH_HEADER,
	REFRESHED_HEADER,
} from "../dataRequest.ts";
import { stripPagePrefix } from "../site/pagePrefix";
import client from "../state/client";
import { serverDataKey } from "./loadData";
import { pushQuery } from "./queryCache";

/**
 * The headers that ask the server to send the current page's server data back
 * with an action's result (see `REFRESH_HEADER`), so the page can re-render
 * without a second request. Its layouts are already rendered and keep their
 * data, as they do on a reload, so their loads are skipped. Empty for a static
 * site, which has no server to ask.
 */
export function refreshHeaders(): Record<string, string> {
	if (client.staticData) return {};
	const current = stripPagePrefix(new URL(document.location.href))?.url;
	if (!current) return {};
	const headers: Record<string, string> = {
		[REFRESH_HEADER]: current.pathname + current.search,
	};
	if (client.layoutStack.length > 0) {
		headers[DATA_REUSE_HEADER] = JSON.stringify(client.layoutStack.map((layout) => layout.path));
	}
	return headers;
}

/**
 * The header that asks the server to send the results of the given queries
 * back with a call's result (see `QUERIES_HEADER`). Empty when there are none,
 * or for a static site.
 *
 * @param keys The queries' urls, without the base path
 */
export function queriesHeaders(keys: Iterable<string>): Record<string, string> {
	const unique = [...new Set(keys)];
	if (client.staticData || unique.length === 0) return {};
	return { [QUERIES_HEADER]: JSON.stringify(unique) };
}

/** The body of a response that carries refreshed data (see `REFRESHED_HEADER`). */
export type RefreshedBody = {
	/** The call's own JSON body, if it had one. */
	form?: unknown;
	/** The call's own status. */
	status?: number;
	/** The current page's server data. */
	data?: unknown;
	/** The refreshed queries' results, by url. */
	queries?: Record<string, unknown>;
};

/**
 * Reads a response that carries refreshed data (see `REFRESHED_HEADER`), or
 * returns undefined for any other response.
 */
export async function readRefreshedBody(response: Response): Promise<RefreshedBody | undefined> {
	if (!response.headers.has(REFRESHED_HEADER)) return undefined;
	return (await response.json()) as RefreshedBody;
}

/** Keeps the refreshed queries' results, re-running the getters that read them. */
export function keepRefreshedQueries(body: RefreshedBody): void {
	for (const [key, value] of Object.entries(body.queries ?? {})) {
		pushQuery(key, value);
	}
}

/**
 * Keeps the current page's refreshed server data for its next navigation, as
 * a prefetch would be.
 */
export function keepRefreshedPageData(body: RefreshedBody): void {
	const current = stripPagePrefix(new URL(document.location.href))?.url;
	if (current && body.data) {
		client.prefetchedServerData[serverDataKey(current.pathname, current.searchParams)] = body.data;
	}
}

/**
 * Reads an action response that carries refreshed data (see
 * `REFRESHED_HEADER`): the page's data and the queries' results are kept, and
 * the action's own JSON body is returned. Returns undefined for any other
 * response.
 */
export async function readRefreshed(response: Response): Promise<{ form: unknown } | undefined> {
	const body = await readRefreshedBody(response);
	if (!body) return undefined;
	keepRefreshedQueries(body);
	keepRefreshedPageData(body);
	return { form: body.form };
}

/**
 * Reads a command response that carries refreshed queries: their results are
 * kept, and the command's own result is returned, as `request` would return
 * it (its JSON body, or a bodiless Response with its status).
 */
export async function readRefreshedCall(response: Response): Promise<unknown> {
	const body = (await readRefreshedBody(response))!;
	keepRefreshedQueries(body);
	return "form" in body ? body.form : new Response(null, { status: body.status ?? 200 });
}
