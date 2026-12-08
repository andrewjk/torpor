import navigate from "./navigate";

/**
 * Loads and renders the page at the supplied path. Returns whether the page
 * was rendered in place: `false` when the document has to take over (a
 * `+server` route, a redirect, or a failed navigation), when a newer
 * navigation superseded this one before it committed, or when a
 * `beforeNavigate` handler cancelled it.
 */
export default async function load(path: string): Promise<boolean> {
	const url = new URL(path, document.location.href);
	return (await navigate(url, false, "goto")).type === "rendered";
}
