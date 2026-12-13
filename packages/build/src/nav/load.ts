import { pushEntry, replaceEntryUrl } from "./history";
import navigate from "./navigate";

export type LoadOptions = {
	/**
	 * Replace the current history entry rather than adding one, e.g. after
	 * creating something, so Back skips the form that created it.
	 */
	replace?: boolean;
};

/**
 * Loads and renders the page at the supplied path, adding a history entry
 * for it (as a link click does), or replacing the current one. Returns
 * whether the page was rendered in place: `false` when the document has to
 * take over (a `+server` route, a redirect, or a failed navigation), when a
 * newer navigation superseded this one before it committed, or when a
 * `beforeNavigate` handler cancelled it. The history is only changed when
 * it was rendered.
 */
export default async function load(path: string, options: LoadOptions = {}): Promise<boolean> {
	const url = new URL(path, document.location.href);
	if ((await navigate(url, false, "goto")).type !== "rendered") return false;
	if (options.replace) {
		replaceEntryUrl(url.toString());
	} else {
		pushEntry(url);
	}
	return true;
}
