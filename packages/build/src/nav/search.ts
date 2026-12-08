import $page from "../state/$page";
import { pushEntry, replaceEntryUrl } from "./history";
import navigate from "./navigate";

/** Options for `setSearch`. */
export type SetSearchOptions = {
	/** Replace the current history entry instead of adding one. */
	replace?: boolean;
};

/**
 * Builds a query string from a record of search params: `"?a=1&b=2"`, or an
 * empty string when there are none. Arrays repeat their key, and `undefined`,
 * `null` and empty-string values are left out.
 *
 * @param values The search params
 * @returns The query string, with its leading `?`
 */
export function searchString(values: Record<string, unknown>): string {
	const params = new URLSearchParams();
	for (const [key, value] of Object.entries(values)) {
		for (const item of Array.isArray(value) ? value : [value]) {
			if (item === undefined || item === null || item === "") continue;
			params.append(key, String(item as string | number | boolean));
		}
	}
	return params.size > 0 ? `?${params}` : "";
}

/**
 * Changes the current page's search params and renders the page for them,
 * adding a history entry (or replacing the current one).
 *
 * An object is merged into `$page.search` (set a key to `undefined` to remove
 * it); a function gets `$page.search` and returns the new params. Returns
 * whether the page was rendered in place (see `load`).
 *
 * @param update The params to change, or a function returning the new params
 * @param options Whether to replace the current history entry
 */
export default async function setSearch<T extends Record<string, any> = Record<string, any>>(
	update: Partial<T> | ((current: T) => T),
	options: SetSearchOptions = {},
): Promise<boolean> {
	const current = ($page.search ?? {}) as T;
	const next = typeof update === "function" ? update(current) : { ...current, ...update };
	const url = new URL(document.location.href);
	url.search = searchString(next);
	const result = await navigate(url, false, "goto");
	if (result.type !== "rendered") return false;
	if (options.replace) {
		replaceEntryUrl(url.toString());
	} else {
		pushEntry(url);
	}
	return true;
}
