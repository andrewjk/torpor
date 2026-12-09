import type PageNavigation from "./PageNavigation";

export default interface PageState {
	status: number;
	url: URL;
	/**
	 * The client navigation in flight (where from, where to, and what started
	 * it), or null when there isn't one, e.g. to show a progress bar. Always
	 * null on the server.
	 */
	navigating?: PageNavigation | null;
	form?: Record<string, string | number>;
	/**
	 * The name of the action that produced `form` (e.g. `"save"` for
	 * `?/save`, or `"default"`), so a `<Form>` can tell whether the result,
	 * and its schema issues, are its own.
	 */
	formAction?: string;
	/**
	 * What the user entered in the form, after a submit without javascript
	 * that failed (a 4xx result, e.g. a schema's issues), so the re-rendered
	 * form shows it again. A `<Form>` with `data` refills itself from it. Files
	 * and fields named like passwords, secrets or tokens are left out.
	 */
	formValues?: Record<string, string | string[]>;
	/**
	 * The url's search params: validated and parsed by the page's `search`
	 * schema when its endpoint (`+page.ts`) declares one, or the raw values
	 * otherwise (one string per param, or an array when a param is repeated).
	 * Type it with `PageSearch<typeof endpoint>`.
	 */
	search?: Record<string, any>;
	/**
	 * The page's locale, from its url (e.g. `"fr"` for `/fr/about`), when the
	 * site has locales (`site.i18n`). The url (`$page.url`) has it taken out.
	 */
	locale?: string;
	/**
	 * The page's Content Security Policy nonce, when the site has a policy
	 * (`site.csp`), for your own inline scripts and styles:
	 * `<script nonce={$page.nonce}>`. Each response has its own; prerendered
	 * pages get hashes instead. Undefined in dev, which has no policy.
	 */
	nonce?: string;
	/**
	 * Static data the page declares for its layouts, from `meta` on the
	 * page's endpoint (`+page.ts`), e.g. `meta: { bare: true }`. Replaced on
	 * every navigation, so a layout can branch on it (`$page.meta.bare`)
	 * without the page having to run a load. See also `data`, which carries
	 * the loads' output -- the same values in every layout's `$props.data`.
	 */
	meta?: Record<string, any>;
	error?: {
		message: string;
	};
	/**
	 * One-shot values from the last action (set via `event.flash`), shown
	 * by the render and consumed with it -- commonly `{ message }` or
	 * `{ type, message }` for a styled banner -- see /build/actions
	 */
	flash?: Record<string, unknown>;
}
