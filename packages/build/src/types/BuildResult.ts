/**
 * What a build produced, passed to the adapter's `postbuild` hook. Adapters
 * that deploy static files (e.g. adapter-static) use it to check that nothing
 * in the site needs a server.
 */
export default interface BuildResult {
	/** The url paths of the pages that were prerendered, e.g. `/posts/1` */
	prerendered: string[];
	/**
	 * The page routes that weren't prerendered, by route path (e.g.
	 * `/posts/[id]`), with the reason: opted out with `prerender: false`, or
	 * redirected when it was rendered
	 */
	notPrerendered: { path: string; reason: string }[];
	/** The `+server` endpoint routes, by route path, which need a server to run */
	endpoints: string[];
	/** The page routes with form actions, by route path, which need a server to post to */
	actions: string[];
}
