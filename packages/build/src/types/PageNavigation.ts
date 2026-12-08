/**
 * What started a navigation:
 *
 * - `enter`: the page was first loaded and hydrated
 * - `link`: a link was clicked
 * - `goto`: `load()` was called
 * - `popstate`: the back or forward button was used
 * - `form`: a form was submitted and its page is being re-rendered, or the
 *   page its action redirected to is being rendered
 * - `reload`: `reload()` was called
 * - `leave`: the document is being unloaded, e.g. by closing the tab, typing
 *   a new url, or following a link to another site
 */
export type NavigationType = "enter" | "link" | "goto" | "popstate" | "form" | "reload" | "leave";

/**
 * A navigation from one page to another, as in `$page.navigating` and the
 * `beforeNavigate` and `afterNavigate` handlers. Urls are without the site's
 * base path, like `$page.url`.
 */
export default interface PageNavigation {
	/** The page being left, or null when the page was first loaded. */
	from: URL | null;
	/** The page being navigated to, or null when the document is unloading. */
	to: URL | null;
	/** What started the navigation. */
	type: NavigationType;
}

/** A navigation that hasn't started yet, which a `beforeNavigate` handler can cancel. */
export interface BeforeNavigation extends PageNavigation {
	/**
	 * Cancels the navigation. When leaving the document, the browser asks the
	 * user whether to leave instead.
	 */
	cancel(): void;
}
