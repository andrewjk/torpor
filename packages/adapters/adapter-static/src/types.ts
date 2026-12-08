/**
 * Options for the static adapter.
 */
export interface StaticOptions {
	/**
	 * Whether the build fails when part of the site needs a server: a page
	 * that isn't prerendered (it opted out, or redirected), a `+server`
	 * endpoint, or a form action. Defaults to `true`. Set it to `false` to
	 * build anyway, with warnings, e.g. when another host serves those routes.
	 */
	strict?: boolean;
}
