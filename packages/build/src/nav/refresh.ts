import { DATA_REUSE_HEADER, REFRESH_HEADER, REFRESHED_HEADER } from "../dataRequest.ts";
import { stripPagePrefix } from "../site/pagePrefix";
import client from "../state/client";
import { serverDataKey } from "./loadData";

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
 * Reads an action response that carries the refreshed page's data (see
 * `REFRESHED_HEADER`): the data is kept for the current page's next
 * navigation, as a prefetch would be, and the action's own JSON body is
 * returned. Returns undefined for any other response.
 */
export async function readRefreshed(response: Response): Promise<{ form: unknown } | undefined> {
	if (!response.headers.has(REFRESHED_HEADER)) return undefined;
	const body = (await response.json()) as { form?: unknown; data?: unknown };
	const current = stripPagePrefix(new URL(document.location.href))?.url;
	if (current && body.data) {
		client.prefetchedServerData[serverDataKey(current.pathname, current.searchParams)] = body.data;
	}
	return { form: body.form };
}
