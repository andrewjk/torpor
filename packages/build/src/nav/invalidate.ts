import { stripPagePrefix } from "../site/pagePrefix";
import client from "../state/client";
import reload from "./reload";

/**
 * Which urls to invalidate: a path (`"/posts"`), a path and query
 * (`"/posts?page=2"`), or a function that's given each url.
 */
export type InvalidateMatch = string | ((url: URL) => boolean);

/**
 * Clears the cached data of pages with a `staleTime` (and any prefetched
 * data), so their next visit loads afresh, then reloads the current page if it
 * matches. With no argument, every page's data is cleared. Returns whether the
 * current page was reloaded and rendered in place.
 *
 * @param match The urls to invalidate, without the site's base path
 */
export default async function invalidate(match?: InvalidateMatch): Promise<boolean> {
	const matches = clearCachedData(match);
	const current = new URL(document.location.href);
	if (matches(stripPagePrefix(current)?.url ?? current)) {
		return await reload();
	}
	return false;
}

/**
 * Clears the cached and prefetched data of the pages that match, without
 * reloading. Returns the matcher, for checking the current page.
 *
 * @param match The urls to clear, without the site's base path
 */
export function clearCachedData(match?: InvalidateMatch): (url: URL) => boolean {
	const origin = document.location.origin;
	const matches = (url: URL): boolean => {
		if (match === undefined) return true;
		if (typeof match === "function") return match(url);
		return match.includes("?") ? url.pathname + url.search === match : url.pathname === match;
	};

	for (const key of client.loadCache.keys()) {
		if (matches(new URL(key, origin))) client.loadCache.delete(key);
	}
	for (const key of Object.keys(client.prefetchedServerData)) {
		if (matches(new URL(key, origin))) delete client.prefetchedServerData[key];
	}
	// Client loads are prefetched by their full location, base path (and
	// locale) included
	for (const key of Object.keys(client.prefetchedData)) {
		const url = new URL(key, origin);
		if (matches(stripPagePrefix(url)?.url ?? url)) delete client.prefetchedData[key];
	}
	return matches;
}
