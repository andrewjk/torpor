/**
 * A Content Security Policy for the site's pages (`site.csp`).
 */
export default interface CspOptions {
	/**
	 * The policy's directives, e.g. `{ "img-src": ["'self'", "data:"] }`.
	 * Torpor adds a nonce (or, for prerendered pages, hashes) to
	 * `script-src` and `style-src` for the scripts and styles it writes, so
	 * they don't need `'unsafe-inline'`. A directive that has
	 * `'unsafe-inline'` gets no nonce, since a nonce would switch it off.
	 *
	 * Defaults to a strict policy: `'self'` for everything, no plugins, and
	 * `'unsafe-inline'` for `style` attributes only (which components use).
	 */
	directives?: Record<string, string[]>;
	/**
	 * Sends the policy as `Content-Security-Policy-Report-Only`, which
	 * reports violations (to a `report-to` or `report-uri` directive) without
	 * blocking anything. For trying a policy out
	 */
	reportOnly?: boolean;
	/**
	 * How server-rendered pages allow Torpor's inline scripts and styles:
	 *
	 * - `"nonce"` (the default): a random nonce in each response. Works with
	 *   any policy, including `'strict-dynamic'`
	 * - `"hash"`: hashes of the inline code, so an unchanged page has the
	 *   same policy and HTML every time. For pages cached by a CDN (where a
	 *   nonce would be shared by everyone the cached copy is served to) and
	 *   304 responses. Linked scripts need `'self'` (or their host) in
	 *   `script-src`. Pages that stream deferred data still use a nonce,
	 *   since their scripts are sent after the policy
	 *
	 * Prerendered pages always use hashes.
	 */
	mode?: "nonce" | "hash";
}
