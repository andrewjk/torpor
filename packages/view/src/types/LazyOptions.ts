/**
 * Options for `lazy`.
 */
type LazyOptions = {
	/**
	 * When to load the component's code and hydrate the server's HTML for it,
	 * when the page is hydrating:
	 *
	 * - `"load"` (the default): straight away
	 * - `"idle"`: when the browser is idle
	 * - `"visible"`: when the component scrolls into view
	 *
	 * Until then, the server's HTML stays as it is, without its event handlers
	 * or effects, and its code isn't preloaded. A component rendered on the
	 * client (e.g. after a client-side navigation) loads straight away.
	 */
	hydrate?: "load" | "idle" | "visible";
};

export default LazyOptions;
