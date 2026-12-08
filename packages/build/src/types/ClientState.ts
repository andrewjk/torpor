import type { LocaleSettings } from "../site/locale";
import Router from "../site/Router";
import type LayoutPath from "./LayoutPath";

export default interface ClientState {
	router: Router;
	layoutStack: LayoutPath[];
	/**
	 * Client-load results a prefetch has warmed, keyed by route path (+ query).
	 * Each value is the in-flight (or resolved) promise, so a navigation that
	 * lands mid-prefetch continues the same request. The navigation that
	 * follows consumes its entry.
	 */
	prefetchedData: Record<string, any>;
	/**
	 * Server-data requests a prefetch has warmed, keyed by page path (+ query).
	 * The navigation that follows consumes its entry, so a prefetched response
	 * is only ever served to the one navigation it was loaded for.
	 */
	prefetchedServerData: Record<string, any>;
	/**
	 * The loaded data of pages with a `staleTime`, keyed by page path (+
	 * query), reused by later visits until it goes stale or is invalidated.
	 */
	loadCache: Map<string, LoadCacheEntry>;
	/** Whether navigations run inside `document.startViewTransition` */
	viewTransitions: boolean;
	/**
	 * Whether the site is served as static files (e.g. by adapter-static), so
	 * a page's server data is read from the `~server.json` file written next
	 * to its prerendered html rather than requested from a server
	 */
	staticData?: boolean;
	/** The site's locales (`site.i18n`), when it has them */
	i18n?: LocaleSettings;
	/**
	 * The locale of the document. Navigating to another locale loads its
	 * document, so this doesn't change.
	 */
	locale?: string;
}

/** A page's loaded data, kept for its `staleTime`. */
export interface LoadCacheEntry {
	/** When the data was loaded (`Date.now()`). */
	time: number;
	/** How long the data stays fresh, in milliseconds. */
	staleTime: number;
	/** Each layout's path and data, in stack order. */
	layouts: { path: string; data: Record<string, any> }[];
	/** The page's own data (its client load and server data). */
	page: Record<string, any>;
}
